-- O cadastro não pede mais CEP nem endereço: a pessoa escolhe a cidade onde quer trabalhar. O que havia é apagado.
ALTER TABLE "professionals"
  DROP CONSTRAINT "professionals_account_complete",
  DROP CONSTRAINT "professionals_personal_complete",
  DROP CONSTRAINT "professionals_cep_format",
  DROP COLUMN "cep",
  DROP COLUMN "street",
  DROP COLUMN "number",
  DROP COLUMN "complement",
  DROP COLUMN "district",
  DROP COLUMN "address_city_id",
  ADD CONSTRAINT "professionals_birth_needs_cpf" CHECK (birth_date IS NULL OR cpf IS NOT NULL);
