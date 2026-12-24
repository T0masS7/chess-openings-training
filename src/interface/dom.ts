type Filho = Node | string | null | undefined | false;

/** Cria um elemento HTML. O texto entra sempre como texto, nunca como HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  nome: K,
  atributos: Partial<Omit<HTMLElementTagNameMap[K], 'style'>> = {},
  ...filhos: Filho[]
): HTMLElementTagNameMap[K] {
  const elemento = Object.assign(document.createElement(nome), atributos);
  elemento.append(...filhos.filter((f): f is Node | string => Boolean(f)));
  return elemento;
}

/** Mostra um elemento e sobe a página se for preciso: no telemóvel, a pista ficava atrás dos botões. */
export function revelar(elemento: HTMLElement): void {
  elemento.hidden = false;
  elemento.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/** Só aceita ligações web, porque os PGN podem vir de fora. */
export const ligacaoSegura = (url: string | undefined): string | null =>
  url && /^https?:\/\//i.test(url) ? url : null;

/** Cria um elemento de desenho (SVG). */
export function svg<K extends keyof SVGElementTagNameMap>(
  nome: K,
  atributos: Record<string, string | number> = {},
  ...filhos: SVGElement[]
): SVGElementTagNameMap[K] {
  const elemento = document.createElementNS('http://www.w3.org/2000/svg', nome);
  for (const [chave, valor] of Object.entries(atributos)) elemento.setAttribute(chave, String(valor));
  elemento.append(...filhos);
  return elemento;
}
