import type { Aleatorio } from '../bot/bot-repertorio.ts';
import type { Nivel } from '../niveis/niveis.ts';
import { Jogo, type Cor } from '../regras/jogo.ts';

/** O que tens de conseguir. */
export type Objetivo = 'mate' | 'promover' | 'empatar';

/** Um final simples, para jogares contra o motor. */
export interface Final {
  id: string;
  nome: string;
  objetivo: Objetivo;
  cor: Cor;
  /** O nível a partir do qual vale a pena. Os mais fáceis vêm primeiro. */
  nivel: Nivel;
  /** Como se faz, uma ideia por frase. */
  comoSeFaz: string[];
  fonte: string;
  fonteUrl: string;
  /** Posições escolhidas e confirmadas com o Stockfish, ou as peças para sortear o sítio delas. */
  posicoes: readonly string[] | { pecas: string };
}

const wikipedia = (titulo: string, seccao = '') => ({
  fonte: `Wikipedia, "${titulo}"`,
  fonteUrl: `https://en.wikipedia.org/wiki/${titulo.replaceAll(' ', '_')}${seccao && `#${seccao}`}`,
});

export const FINAIS: readonly Final[] = [
  {
    id: 'duas-torres',
    nome: 'Mate com duas torres',
    objetivo: 'mate',
    cor: 'brancas',
    nivel: 400,
    comoSeFaz: [
      'Uma torre fecha uma fila: o rei já não a pode passar.',
      'A outra dá xeque na fila ao lado, e o rei tem de recuar.',
      'Vão-se revezando até à última fila.',
      'Se o rei atacar uma torre, leva-a para longe, sem sair da fila dela.',
    ],
    ...wikipedia('Checkmate', 'Two_major_pieces'),
    posicoes: { pecas: 'KRR' },
  },
  {
    id: 'dama',
    nome: 'Mate com a dama',
    objetivo: 'mate',
    cor: 'brancas',
    nivel: 400,
    comoSeFaz: [
      'Com a dama, fecha o rei numa caixa e faz a caixa cada vez mais pequena.',
      'Quando ele estiver na borda, traz o teu rei para junto dele.',
      'Cuidado com o rei afogado: se ele não estiver em xeque nem tiver jogadas, é empate.',
    ],
    ...wikipedia('Checkmate', 'King_and_queen'),
    posicoes: { pecas: 'KQ' },
  },
  {
    id: 'peao-a-correr',
    nome: 'Apanhar um peão a correr',
    objetivo: 'empatar',
    cor: 'brancas',
    nivel: 400,
    comoSeFaz: [
      'Imagina um quadrado que vai do peão até à casa onde ele faz dama.',
      'Se o teu rei entrar nesse quadrado, chega a tempo de o apanhar.',
      'Sem o peão, ninguém consegue dar mate: é empate.',
    ],
    ...wikipedia('King and pawn versus king endgame', 'Rule_of_the_square'),
    posicoes: [
      '8/2k5/6p1/8/8/8/8/1K6 w - - 0 1',
      '8/5k2/8/8/7p/8/8/3K4 w - - 0 1',
      '3k4/8/8/8/3p3K/8/8/8 w - - 0 1',
      '8/1K6/4p3/8/k7/8/8/8 w - - 0 1',
      '8/8/6k1/8/p7/8/8/4K3 w - - 0 1',
      '8/K7/6p1/8/k7/8/8/8 w - - 0 1',
      '6k1/8/8/3K4/7p/8/8/8 w - - 0 1',
      '8/8/8/3K4/1k4p1/8/8/8 w - - 0 1',
      '8/8/8/4k3/8/p7/8/3K4 w - - 0 1',
      '8/8/2p2K2/8/5k2/8/8/8 w - - 0 1',
    ],
  },
  {
    id: 'torre',
    nome: 'Mate com uma torre',
    objetivo: 'mate',
    cor: 'brancas',
    nivel: 700,
    comoSeFaz: [
      'A torre fecha uma fila ou uma coluna, e o rei fica preso num dos lados.',
      'Traz o teu rei para a frente do dele.',
      'Quando os reis estiverem frente a frente, dá xeque com a torre: ele tem de recuar.',
      'Repete até à borda. Protege sempre a torre.',
    ],
    ...wikipedia('Checkmate', 'King_and_rook'),
    posicoes: { pecas: 'KR' },
  },
  {
    id: 'rei-e-peao',
    nome: 'Rei e peão contra rei',
    objetivo: 'promover',
    cor: 'brancas',
    nivel: 700,
    comoSeFaz: [
      'O teu rei vai à frente, a abrir caminho. O peão vem atrás.',
      'Quando os reis ficam frente a frente, quem não tem de jogar é que ganha espaço.',
      'Se o peão avançar cedo demais, o outro rei põe-se à frente dele e é empate.',
    ],
    ...wikipedia('King and pawn versus king endgame'),
    posicoes: [
      '8/8/2k5/8/3K4/2P5/8/8 w - - 0 1',
      '8/8/3k4/8/4PK2/8/8/8 w - - 0 1',
      '5k2/8/8/4K3/5P2/8/8/8 w - - 0 1',
      '8/8/k7/8/1PK5/8/8/8 w - - 0 1',
      '8/2k5/4K3/3P4/8/8/8/8 w - - 0 1',
      '5k2/8/8/3K4/4P3/8/8/8 w - - 0 1',
      '8/3k4/8/8/3KP3/8/8/8 w - - 0 1',
      '3k4/8/8/3KP3/8/8/8/8 w - - 0 1',
      '8/3k4/8/2K5/3P4/8/8/8 w - - 0 1',
      '8/4k3/8/2K5/3P4/8/8/8 w - - 0 1',
      '8/8/2K1k3/8/3P4/8/8/8 w - - 0 1',
      '8/8/8/5K1k/8/6P1/8/8 w - - 0 1',
    ],
  },
  {
    id: 'dois-bispos',
    nome: 'Mate com dois bispos',
    objetivo: 'mate',
    cor: 'brancas',
    nivel: 1000,
    comoSeFaz: [
      'Lado a lado, os bispos fecham diagonais seguidas, e o rei não as passa.',
      'O teu rei ajuda a empurrá-lo para a borda, e depois para um canto.',
      'O mate faz-se no canto ou na casa ao lado. Tens 50 jogadas.',
    ],
    ...wikipedia('Checkmate', 'Two_bishops'),
    posicoes: { pecas: 'KBB' },
  },
  {
    id: 'torre-e-peao',
    nome: 'Torre e peão: fazer a ponte',
    objetivo: 'promover',
    cor: 'brancas',
    nivel: 1000,
    comoSeFaz: [
      'O teu rei está à frente do peão. Primeiro, a torre afasta o outro rei uma coluna.',
      'Depois leva a torre à 4.ª fila.',
      'O teu rei sai, leva xeques, e a torre tapa o último: é a ponte.',
      'Chama-se posição de Lucena.',
    ],
    ...wikipedia('Lucena position'),
    posicoes: [
      '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
      '2K1k3/2P5/8/8/8/8/1r6/3R4 w - - 0 1',
      '3K1k2/3P4/8/8/8/8/2r5/4R3 w - - 0 1',
      '4K1k1/4P3/8/8/8/8/3r4/5R2 w - - 0 1',
      '2k1K3/4P3/8/8/8/8/5r2/3R4 w - - 0 1',
      '3k1K2/5P2/8/8/8/8/6r1/4R3 w - - 0 1',
    ],
  },
  {
    id: 'torre-contra-torre-e-peao',
    nome: 'Torre contra torre e peão: aguentar',
    objetivo: 'empatar',
    cor: 'pretas',
    nivel: 1000,
    comoSeFaz: [
      'O teu rei fica à frente do peão.',
      'A torre guarda a 6.ª fila, para o rei dele não passar.',
      'Quando o peão chegar à 6.ª fila, leva a torre para longe e dá xeques por trás.',
      'Chama-se posição de Philidor. Aguenta 12 jogadas.',
    ],
    ...wikipedia('Philidor position'),
    posicoes: [
      '4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1',
      '3k4/7R/r7/2KP4/8/8/8/8 b - - 0 1',
      '5k2/R7/7r/4KP2/8/8/8/8 b - - 0 1',
      '2k5/7R/r7/1KP5/8/8/8/8 b - - 0 1',
      '4k3/R7/7r/5K2/4P3/8/8/8 b - - 0 1',
      '3k4/R7/7r/4K3/3P4/8/8/8 b - - 0 1',
    ],
  },
];

/** Uma posição para começar. */
export function sortearPosicao({ posicoes }: Final, aleatorio: Aleatorio = Math.random): string {
  if (!('pecas' in posicoes)) return posicoes[Math.floor(aleatorio() * posicoes.length)]!;
  for (;;) {
    const fen = sortearPecas(posicoes.pecas, aleatorio);
    if (fen) return fen;
  }
}

/** As tuas peças e o rei dele em casas à sorte. Null se a posição não servir. */
function sortearPecas(pecas: string, aleatorio: Aleatorio): string | null {
  const casas = new Map<number, string>();
  for (const peca of `${pecas}k`) {
    const casa = Math.floor(aleatorio() * 64);
    if (casas.has(casa)) return null;
    casas.set(casa, peca);
  }
  const onde = (qual: string) => [...casas].filter(([, p]) => p === qual).map(([c]) => [c % 8, Math.floor(c / 8)] as const);
  const [[x, y], [a, b]] = [onde('K')[0]!, onde('k')[0]!];
  // Longe da borda, para haver trabalho a fazer. E os reis não se podem tocar.
  if (a < 2 || a > 5 || b < 2 || b > 5 || Math.max(Math.abs(x - a), Math.abs(y - b)) < 2) return null;
  // Dois bispos na mesma cor não dão mate.
  const cores = onde('B').map(([coluna, fila]) => (coluna + fila) % 2);
  if (cores.length === 2 && cores[0] === cores[1]) return null;
  const filas = Array.from({ length: 8 }, (_, fila) =>
    Array.from({ length: 8 }, (_, coluna) => casas.get(fila * 8 + coluna) ?? '1')
      .join('')
      .replace(/1+/g, (vazias) => String(vazias.length)),
  );
  const fen = `${filas.join('/')} w - - 0 1`;
  try {
    // Jogas tu: o rei dele não pode já estar em xeque, nem poder comer uma peça tua a seguir.
    const contrario = new Jogo(fen.replace(' w ', ' b '));
    if (contrario.emXeque || contrario.possiveis.some((l) => l.captura)) return null;
    return new Jogo(fen).possiveis.length > 0 ? fen : null;
  } catch {
    return null;
  }
}
