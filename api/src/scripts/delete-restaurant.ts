import { option, run } from './context';

/**
 * Apaga um contato de restaurante a pedido dele:
 *   npm run restaurants:delete -- <id> --staff equipe@exemplo.com.br
 * Fica registrado que alguém da equipe apagou, sem nenhum dado do restaurante.
 */
run(async (prisma, args) => {
  const [id] = args;
  const email = option(args, 'staff')?.toLowerCase();
  if (!id || id.startsWith('--') || !email) throw new Error('Uso: npm run restaurants:delete -- <id> --staff equipe@exemplo.com.br');
  const staff = await prisma.user.findUnique({ where: { email } });
  if (!staff?.isStaff) throw new Error('Este e-mail não é de uma conta da equipe.');
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.restaurantInterest.deleteMany({ where: { id } });
    if (count === 0) throw new Error('Nenhum contato com este id.');
    await tx.auditEvent.create({ data: { action: 'restaurant_deleted', actorUserId: staff.id, subjectId: id } });
  });
  console.log('Contato apagado.');
});
