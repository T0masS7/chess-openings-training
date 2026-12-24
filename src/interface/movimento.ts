const pedido = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');

/** O sistema pede menos movimento? Pergunta-se de cada vez, porque pode mudar com a app aberta. */
export const poucoMovimento = (): boolean => pedido?.matches ?? false;

/** Para deslizar a página ou uma lista. */
export const comoDeslizar = (): ScrollBehavior => (poucoMovimento() ? 'instant' : 'smooth');
