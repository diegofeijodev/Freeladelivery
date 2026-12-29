#!/usr/bin/env bash
# Cria na AWS o que a produção usa: bucket das cópias, permissão da máquina, firewall, máquina, IP fixo e alerta de gasto.
# Roda no CloudShell da conta do Delivery. Se parar no meio, pode rodar de novo: o que já existe fica como está. Nenhuma chave de acesso da AWS é criada.
#   ACCOUNT=número-da-conta SSH_KEY='ssh-ed25519 AAAA...' SSH_FROM=ip-de-quem-sobe ALERT_EMAIL=... bash infra/aws-create.sh
set -euo pipefail
cd "$(dirname "$0")"
: "${ACCOUNT:?diga o número da conta}" "${SSH_KEY:?diga a chave pública}" "${SSH_FROM:?diga o IP que entra por SSH}" "${ALERT_EMAIL:?diga o e-mail do alerta}"
export AWS_DEFAULT_REGION=sa-east-1 AWS_PAGER=
NAME=freela-delivery
BUCKET=$NAME-copias-$ACCOUNT
UBUNTU=/aws/service/canonical/ubuntu/server/24.04/stable/current/amd64/hvm/ebs-gp3/ami-id
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT

[ "$(aws sts get-caller-identity --query Account --output text)" = "$ACCOUNT" ] || { echo "Esta não é a conta $ACCOUNT. Parei."; exit 1; }
existing=$(aws ec2 describe-instances --filters "Name=tag:Name,Values=$NAME" Name=instance-state-name,Values=pending,running,stopping,stopped \
  --query 'Reservations[].Instances[].InstanceId' --output text)
has() { "$@" >/dev/null 2>&1; }

echo "1. Bucket das cópias, fechado"
has aws s3api head-bucket --bucket "$BUCKET" || aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration LocationConstraint=sa-east-1 >/dev/null
aws s3api put-public-access-block --bucket "$BUCKET" \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
# O que a máquina apagar ou trocar ainda fica 10 dias. Com os 14 da cópia do banco, cabe nos 30 dias que a página de privacidade promete.
aws s3api put-bucket-versioning --bucket "$BUCKET" --versioning-configuration Status=Enabled
aws s3api put-bucket-lifecycle-configuration --bucket "$BUCKET" --lifecycle-configuration '{"Rules":[{"ID":"limpeza","Status":"Enabled","Filter":{"Prefix":""},
  "NoncurrentVersionExpiration":{"NoncurrentDays":10},"Expiration":{"ExpiredObjectDeleteMarker":true},"AbortIncompleteMultipartUpload":{"DaysAfterInitiation":2}}]}' >/dev/null
aws s3api put-bucket-policy --bucket "$BUCKET" --policy '{"Version":"2012-10-17","Statement":[{"Sid":"SoComHttps","Effect":"Deny","Principal":"*","Action":"s3:*",
  "Resource":["arn:aws:s3:::'"$BUCKET"'","arn:aws:s3:::'"$BUCKET"'/*"],"Condition":{"Bool":{"aws:SecureTransport":"false"}}}]}'

echo "2. Permissão da máquina: só este bucket, sem apagar versão antiga"
has aws iam get-role --role-name $NAME-server || aws iam create-role --role-name $NAME-server --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow",
  "Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null
aws iam put-role-policy --role-name $NAME-server --policy-name copias --policy-document '{"Version":"2012-10-17","Statement":[
  {"Effect":"Allow","Action":"s3:ListBucket","Resource":"arn:aws:s3:::'"$BUCKET"'"},
  {"Effect":"Allow","Action":["s3:GetObject","s3:PutObject","s3:DeleteObject"],"Resource":"arn:aws:s3:::'"$BUCKET"'/*"}]}'
has aws iam get-instance-profile --instance-profile-name $NAME-server || aws iam create-instance-profile --instance-profile-name $NAME-server >/dev/null
if [ "$(aws iam get-instance-profile --instance-profile-name $NAME-server --query 'length(InstanceProfile.Roles)')" = 0 ]; then
  aws iam add-role-to-instance-profile --instance-profile-name $NAME-server --role-name $NAME-server
  sleep 20 # O EC2 demora um pouco para enxergar a permissão nova.
fi

echo "3. Chave e firewall: site para todos, SSH só de $SSH_FROM"
printf '%s\n' "$SSH_KEY" >"$tmp/key.pub"
has aws ec2 describe-key-pairs --key-names $NAME || aws ec2 import-key-pair --key-name $NAME --public-key-material "fileb://$tmp/key.pub" >/dev/null
vpc=$(aws ec2 describe-vpcs --filters Name=is-default,Values=true --query 'Vpcs[0].VpcId' --output text)
group=$(aws ec2 describe-security-groups --filters "Name=group-name,Values=$NAME" "Name=vpc-id,Values=$vpc" --query 'SecurityGroups[].GroupId' --output text)
[ -n "$group" ] || group=$(aws ec2 create-security-group --group-name $NAME --description "Freela Delivery" --vpc-id "$vpc" --query GroupId --output text)
rules=$(aws ec2 describe-security-groups --group-ids "$group" --query 'length(SecurityGroups[0].IpPermissions)')
[ "$rules" != 0 ] || aws ec2 authorize-security-group-ingress --group-id "$group" --ip-permissions \
  'IpProtocol=tcp,FromPort=80,ToPort=80,IpRanges=[{CidrIp=0.0.0.0/0}]' \
  'IpProtocol=tcp,FromPort=443,ToPort=443,IpRanges=[{CidrIp=0.0.0.0/0}]' \
  "IpProtocol=tcp,FromPort=22,ToPort=22,IpRanges=[{CidrIp=$SSH_FROM/32}]" >/dev/null

echo "4. Máquina"
# standard: no padrão da t3, uso acima do normal gasta crédito a mais. Limite 1 nos metadados: os contêineres não alcançam a permissão da máquina.
instance=$existing
[ -n "$instance" ] || instance=$(aws ec2 run-instances --image-id "resolve:ssm:$UBUNTU" --instance-type t3.micro --key-name $NAME --security-group-ids "$group" \
  --iam-instance-profile Name=$NAME-server --credit-specification CpuCredits=standard --disable-api-termination \
  --metadata-options HttpTokens=required,HttpPutResponseHopLimit=1,HttpEndpoint=enabled \
  --block-device-mappings '[{"DeviceName":"/dev/sda1","Ebs":{"VolumeSize":20,"VolumeType":"gp3","Encrypted":true,"DeleteOnTermination":false}}]' \
  --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=$NAME}]" "ResourceType=volume,Tags=[{Key=Name,Value=$NAME}]" \
  --user-data file://server-setup.sh --query 'Instances[0].InstanceId' --output text)
aws ec2 wait instance-running --instance-ids "$instance"

echo "5. IP fixo"
address=$(aws ec2 describe-addresses --filters "Name=tag:Name,Values=$NAME" --query 'Addresses[].AllocationId' --output text)
[ -n "$address" ] || address=$(aws ec2 allocate-address --domain vpc --tag-specifications "ResourceType=elastic-ip,Tags=[{Key=Name,Value=$NAME}]" --query AllocationId --output text)
aws ec2 associate-address --instance-id "$instance" --allocation-id "$address" >/dev/null
ip=$(aws ec2 describe-addresses --allocation-ids "$address" --query 'Addresses[0].PublicIp' --output text)

echo "6. Alerta de gasto, sem descontar o crédito"
notice() { printf '{"Notification":{"NotificationType":"%s","ComparisonOperator":"GREATER_THAN","Threshold":%s,"ThresholdType":"PERCENTAGE"},"Subscribers":[{"SubscriptionType":"EMAIL","Address":"%s"}]}' "$1" "$2" "$ALERT_EMAIL"; }
has aws budgets describe-budget --account-id "$ACCOUNT" --budget-name $NAME || aws budgets create-budget --account-id "$ACCOUNT" --budget '{"BudgetName":"'$NAME'","BudgetLimit":{"Amount":"25","Unit":"USD"},"TimeUnit":"MONTHLY",
  "BudgetType":"COST","CostTypes":{"IncludeCredit":false,"IncludeRefund":false}}' \
  --notifications-with-subscribers "[$(notice ACTUAL 80),$(notice FORECASTED 100)]"

echo "Criado. IP: $ip  Máquina: $instance  Bucket: $BUCKET"
echo "A máquina ainda está se preparando. Por SSH: cloud-init status --wait"
