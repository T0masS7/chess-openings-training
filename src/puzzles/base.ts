import type { Cor } from '../regras/jogo.ts';

/** Os ficheiros dos puzzles guardam o número do tema nesta lista: temas novos só entram no fim. */
export const TEMAS = [
  ...(['peca-solta', 'mate-em-1', 'mate-em-2', 'garfo', 'cravada'] as const),
  ...(['descoberta', 'desvio', 'atracao', 'peca-presa', 'mate-em-3', 'final'] as const),
] as const;
export type Tema = (typeof TEMAS)[number];

/** Um puzzle da base do Lichess. */
export interface Puzzle {
  /** O código no Lichess, ex.: "000rZ". */
  id: string;
  /** A posição antes da jogada do adversário. */
  fen: string;
  /** Em UCI: a jogada do adversário, a tua, a resposta dele, a tua... Acaba sempre numa tua. */
  lances: string[];
  rating: number;
  tema: Tema;
  /** O lado que jogas. */
  cor: Cor;
}

/**
 * Como cada puzzle vem no ficheiro, para ocupar pouco: código, posição sem contadores, lances,
 * rating e número do tema.
 */
export type PuzzleGuardado = [id: string, posicao: string, lances: string, rating: number, tema: number];

export function abrirPuzzle([id, posicao, lances, rating, tema]: PuzzleGuardado): Puzzle {
  return {
    id,
    fen: `${posicao} 0 1`,
    lances: lances.split(' '),
    rating,
    tema: TEMAS[tema]!,
    // Na posição guardada joga o adversário.
    cor: posicao.split(' ')[1] === 'w' ? 'pretas' : 'brancas',
  };
}

// ---------- Faixas ----------

/** Os puzzles estão em ficheiros por dificuldade. Ficam todos no aparelho, mas só se abre o que é preciso. */
const FICHEIROS: { de: number; abrir: () => Promise<{ default: unknown }> }[] = [
  { de: 400, abrir: () => import('./faixas/400.json', { with: { type: 'json' } }) },
  { de: 600, abrir: () => import('./faixas/600.json', { with: { type: 'json' } }) },
  { de: 800, abrir: () => import('./faixas/800.json', { with: { type: 'json' } }) },
  { de: 1000, abrir: () => import('./faixas/1000.json', { with: { type: 'json' } }) },
  { de: 1300, abrir: () => import('./faixas/1300.json', { with: { type: 'json' } }) },
  { de: 1600, abrir: () => import('./faixas/1600.json', { with: { type: 'json' } }) },
  { de: 1900, abrir: () => import('./faixas/1900.json', { with: { type: 'json' } }) },
];
/** O rating mais baixo de cada faixa. */
export const COMECO_DAS_FAIXAS = FICHEIROS.map(({ de }) => de);

const abertas = new Map<number, Promise<Puzzle[]>>();

function abrirFaixa({ de, abrir }: (typeof FICHEIROS)[number]): Promise<Puzzle[]> {
  const jaAberta = abertas.get(de);
  if (jaAberta) return jaAberta;
  const pedido = abrir().then(({ default: todos }) => (todos as PuzzleGuardado[]).map(abrirPuzzle));
  abertas.set(de, pedido);
  // Se falhar (sem rede na primeira visita, por exemplo), da próxima vez tenta de novo.
  pedido.catch(() => abertas.delete(de));
  return pedido;
}

/** As faixas com ratings entre `de` e `ate`. Fora dos limites, a faixa da ponta. */
const entre = (de: number, ate: number) =>
  FICHEIROS.filter((f, i) => (f.de <= ate || i === 0) && ((FICHEIROS[i + 1]?.de ?? Infinity) > de || i === FICHEIROS.length - 1));

/** O começo de cada uma dessas faixas. */
export const faixasEntre = (de: number, ate: number): number[] => entre(de, ate).map((f) => f.de);

/** Os puzzles dessas faixas. */
export async function carregarPuzzles(de = 0, ate = Infinity): Promise<Puzzle[]> {
  return (await Promise.all(entre(de, ate).map(abrirFaixa))).flat();
}
