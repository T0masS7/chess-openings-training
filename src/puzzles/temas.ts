import type { Tema } from './base.ts';
import type { Resolucao } from './resolucao.ts';

/** Só se mostra no fim: antes, o nome do tema já era meia resposta. */
export const EXPLICACOES: Record<Tema, { nome: string; texto: string }> = {
  'peca-solta': {
    nome: 'Peça solta',
    texto: 'Uma peça sem ninguém a defendê-la. Antes de jogares, vê sempre se há alguma.',
  },
  'mate-em-1': {
    nome: 'Mate em 1',
    texto: 'Um xeque sem resposta: o rei não foge, nada o tapa e ninguém toma a peça que ataca.',
  },
  'mate-em-2': {
    nome: 'Mate em 2',
    texto: 'A primeira jogada tira as saídas ao rei. A segunda dá o xeque-mate.',
  },
  garfo: {
    nome: 'Garfo',
    texto: 'Uma peça ataca duas coisas ao mesmo tempo. O adversário só consegue salvar uma.',
  },
  cravada: {
    nome: 'Cravada',
    texto: 'Uma peça que não pode sair: atrás dela está o rei ou outra peça mais valiosa.',
  },
};

const IDEIAS: Record<Tema, string> = {
  'peca-solta': 'Há uma peça do adversário mal defendida. Procura-a.',
  'mate-em-1': 'Há xeque-mate numa só jogada. Vê todos os xeques que podes dar.',
  'mate-em-2': 'Há xeque-mate em duas jogadas. Procura uma que deixe o rei quase sem saídas.',
  garfo: 'Procura uma jogada que ataque duas coisas ao mesmo tempo. Pode ser já, ou na jogada seguinte.',
  cravada: 'Há uma peça que não pode sair, porque atrás dela está outra mais valiosa. Aproveita.',
};

/** A ideia do que falta jogar, sem dizer a jogada. */
export function ideiaDoPuzzle({ puzzle, certa, noInicio }: Resolucao): string {
  if (noInicio || !certa) return IDEIAS[puzzle.tema];
  if (certa.san.endsWith('#')) return 'Agora já há xeque-mate numa só jogada.';
  if (certa.san.includes('x')) return 'Agora há uma captura boa. Vê o que ficou mal defendido.';
  return certa.san.endsWith('+') ? 'Continua a atacar: há um xeque forte.' : 'Continua com a mesma ideia.';
}
