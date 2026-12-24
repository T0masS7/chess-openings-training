const pedido = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');

/** O sistema pede menos movimento? Pergunta-se de cada vez, porque pode mudar com a app aberta. */
export const poucoMovimento = (): boolean => pedido?.matches ?? false;

/** Um texto que mudou aparece com suavidade. Os painéis que se abrem fazem o mesmo sozinhos, no estilo.css. */
export function aparecer(elemento: HTMLElement): void {
  if (!poucoMovimento()) elemento.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
}

/** Para deslizar a página ou uma lista. */
export const comoDeslizar = (): ScrollBehavior => (poucoMovimento() ? 'instant' : 'smooth');
