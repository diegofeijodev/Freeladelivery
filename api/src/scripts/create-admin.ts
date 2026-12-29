import { randomBytes } from 'node:crypto';
import { CLEARED, NO_RESET_LINK } from '../common/auth/login-lock';
import { hashPassword } from '../common/auth/password';
import { email as emailField, fullName } from '../common/http/fields';
import { searchable } from '../domain/text';
import { option, run } from './context';

/**
 * Cria a conta da equipe, ou dá senha nova para uma que já existe:
 *   npm run admin:create -- --email equipe@exemplo.com.br --name "Nome Sobrenome"
 * A senha é sorteada e aparece uma vez só, aqui.
 */
run(async (prisma, args) => {
  const parsed = emailField.safeParse(option(args, 'email') ?? '');
  if (!parsed.success) throw new Error('Uso: npm run admin:create -- --email equipe@exemplo.com.br --name "Nome Sobrenome"');
  const email = parsed.data;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && !existing.isStaff) throw new Error('Este e-mail já é de um profissional. Use outro para a equipe.');

  const password = randomBytes(12).toString('base64url');
  const passwordHash = await hashPassword(password);
  if (existing) {
    await prisma.$transaction([
      prisma.user.update({ where: { id: existing.id }, data: { passwordHash, ...CLEARED, ...NO_RESET_LINK } }),
      prisma.session.deleteMany({ where: { userId: existing.id } }),
    ]);
  } else {
    const name = fullName.safeParse(option(args, 'name') ?? '');
    if (!name.success) throw new Error('Diga o nome completo: --name "Nome Sobrenome"');
    await prisma.user.create({ data: { email, name: name.data, searchName: searchable(name.data), passwordHash, isStaff: true } });
  }
  console.log(`${existing ? 'Senha nova' : 'Conta criada'} para ${email}\nSenha: ${password}\nEla não aparece de novo. Guarde agora.`);
});
