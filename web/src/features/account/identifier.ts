/** O que a pessoa digitou em "Entrar", para não digitar de novo em "Esqueci a senha". Só na memória da página. */
let typed = '';
export const typedIdentifier = () => typed;
export const rememberIdentifier = (value: string) => {
  typed = value;
};
