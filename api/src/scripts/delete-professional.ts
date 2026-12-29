import { DiskDocumentStorage } from '../adapters/disk-document-storage';
import { loadEnv } from '../common/config/env';
import { option, run } from './context';

/**
 * Apaga o cadastro de um profissional quando ele não consegue fazer isso pela conta, ou quando é menor de idade:
 *   npm run accounts:delete -- <id do cadastro> --staff equipe@exemplo.com.br
 * Faz o mesmo que "Excluir meu cadastro". Fica registrado quem da equipe apagou, sem dado da pessoa.
 */
run(async (prisma, args) => {
  const [id] = args;
  const email = option(args, 'staff')?.toLowerCase();
  if (!id || id.startsWith('--') || !email) throw new Error('Uso: npm run accounts:delete -- <id> --staff equipe@exemplo.com.br');
  const staff = await prisma.user.findUnique({ where: { email } });
  if (!staff?.isStaff) throw new Error('Este e-mail não é de uma conta da equipe.');
  const keys = await prisma.$transaction(async (tx) => {
    // Travar o cadastro impede um envio de documento no meio, que deixaria um arquivo sem dono.
    const found = await tx.$queryRaw<unknown[]>`SELECT 1 FROM professionals WHERE user_id::text = ${id} FOR UPDATE`;
    if (found.length === 0) throw new Error('Nenhum cadastro com este id.');
    const documents = await tx.document.findMany({ where: { userId: id }, select: { storageKey: true } });
    await tx.auditEvent.updateMany({ where: { subjectId: id }, data: { data: {} } });
    await tx.auditEvent.create({ data: { action: 'account_deleted', actorUserId: staff.id, subjectId: id } });
    await tx.user.delete({ where: { id } });
    return documents.map((d) => d.storageKey);
  });
  const storage = new DiskDocumentStorage(loadEnv().STORAGE_DIR);
  for (const key of keys) await storage.remove(key);
  console.log(`Cadastro apagado, com ${keys.length} arquivo(s).`);
});
