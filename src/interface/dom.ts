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

/** Só aceita ligações web, porque os PGN podem vir de fora. */
export const ligacaoSegura = (url: string | undefined): string | null =>
  url && /^https?:\/\//i.test(url) ? url : null;
