import { lerAbertura } from './pgn.ts';
import { Repertorio } from './repertorio.ts';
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
  /** Nome do PGN importado de onde veio, se não for uma das aberturas da app. */
  importada?: string;
}

export const carregarCatalogo = (): Abertura[] =>
  organizar(
    Object.entries(ficheiros).flatMap(([caminho, pgn]) => lerAbertura(pgn, caminho.split('/').pop()!)),
  );

/** Junta linhas soltas em aberturas e variantes, pela ordem em que aparecem. */
export function organizar(linhas: readonly Linha[]): Abertura[] {
  return [...agrupar(linhas, (l) => l.abertura)].map(([nome, daAbertura]) => ({
    nome,
    linhas: daAbertura,
    variantes: [...agrupar(daAbertura, (l) => l.variante)].map(([variante, daVariante]) => ({
      nome: variante,
      linhas: daVariante,
    })),
  }));
}

/** Como fica uma abertura tua que tem o nome de uma da app. */
export const nomeDaTua = (nome: string): string => `${nome} (tua)`;

/**
 * Uma abertura tua pode ter o nome de uma que a app só ganhou depois. Muda-se o nome à tua e não
 * os ids das linhas, por isso o progresso fica.
 */
export function distinguirDasDaApp(tuas: readonly Abertura[], daApp: readonly Abertura[]): Abertura[] {
  const nomes = new Set(daApp.map((a) => a.nome));
  return tuas.map((a) => {
    if (!nomes.has(a.nome)) return a;
    const nome = nomeDaTua(a.nome);
    const mudar = (linhas: readonly Linha[]) => linhas.map((l) => ({ ...l, abertura: nome }));
    const variantes = a.variantes.map((v) => ({ ...v, linhas: mudar(v.linhas) }));
    return { ...a, nome, variantes, linhas: variantes.flatMap((v) => v.linhas) };
  });
}

/** Um repertório por abertura, para julgar jogadas sem misturar aberturas diferentes. */
export const repertoriosPorAbertura = (aberturas: readonly Abertura[]): Map<string, Repertorio> =>
  new Map(aberturas.map((a) => [a.nome, new Repertorio(a.linhas)]));

function agrupar(linhas: readonly Linha[], por: (l: Linha) => string): Map<string, Linha[]> {
  const grupos = new Map<string, Linha[]>();
  for (const linha of linhas) {
    const grupo = grupos.get(por(linha));
    if (grupo) grupo.push(linha);
    else grupos.set(por(linha), [linha]);
  }
  return grupos;
}
