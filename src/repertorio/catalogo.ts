import { lerAbertura } from './pgn.ts';
import type { Linha } from './tipos.ts';

/** Todos os ficheiros .pgn da pasta aberturas/ entram aqui sozinhos. */
const ficheiros = import.meta.glob<string>('/aberturas/*.pgn', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export interface Variante {
  nome: string;
  linhas: Linha[];
}

export interface Abertura {
  nome: string;
  linhas: Linha[];
  variantes: Variante[];
}

export function carregarCatalogo(): Abertura[] {
  const linhas = Object.entries(ficheiros).flatMap(([caminho, pgn]) =>
    lerAbertura(pgn, caminho.split('/').pop()!),
  );
  return [...agrupar(linhas, (l) => l.abertura)].map(([nome, daAbertura]) => ({
    nome,
    linhas: daAbertura,
    variantes: [...agrupar(daAbertura, (l) => l.variante)].map(([variante, daVariante]) => ({
      nome: variante,
      linhas: daVariante,
    })),
  }));
}

function agrupar(linhas: readonly Linha[], por: (l: Linha) => string): Map<string, Linha[]> {
  const grupos = new Map<string, Linha[]>();
  for (const linha of linhas) {
    const grupo = grupos.get(por(linha));
    if (grupo) grupo.push(linha);
    else grupos.set(por(linha), [linha]);
  }
  return grupos;
}
