import type { Cor } from '../regras/jogo.ts';

export const TEMAS = ['peca-solta', 'mate-em-1', 'mate-em-2', 'garfo', 'cravada'] as const;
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

let pedido: Promise<Puzzle[]> | null = null;

/** Os puzzles estão num ficheiro à parte: só se abre quando fazes o primeiro. */
export function carregarPuzzles(): Promise<Puzzle[]> {
  pedido ??= import('./puzzles.json', { with: { type: 'json' } }).then(({ default: todos }) =>
    (todos as unknown as PuzzleGuardado[]).map(abrirPuzzle),
  );
  // Se falhar (sem rede na primeira visita, por exemplo), da próxima vez tenta de novo.
  pedido.catch(() => (pedido = null));
  return pedido;
}
