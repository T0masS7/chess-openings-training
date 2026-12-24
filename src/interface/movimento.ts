const pedido = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');

/** O sistema pede menos movimento? Pergunta-se de cada vez, porque pode mudar com a app aberta. */
export const poucoMovimento = (): boolean => pedido?.matches ?? false;

/** Um texto que mudou aparece com suavidade. Os painéis que se abrem fazem o mesmo sozinhos, no estilo.css. */
export function aparecer(elemento: HTMLElement): void {
  if (!poucoMovimento()) elemento.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
}

/** Mais depressa do que isto, já não se segue uma animação: vai logo para o sítio. */
const DEPRESSA_MS = 250;

/** Diz, a cada passo, se veio logo a seguir ao anterior, como ao carregar sem largar numa seta do teclado. */
export function medirPassos(): () => boolean {
  let ultimo = -Infinity;
  return () => {
    const agora = performance.now();
    const depressa = agora - ultimo <= DEPRESSA_MS;
    ultimo = agora;
    return depressa;
  };
}

/** Para deslizar a página ou uma lista. */
export const comoDeslizar = (): ScrollBehavior => (poucoMovimento() ? 'instant' : 'smooth');
