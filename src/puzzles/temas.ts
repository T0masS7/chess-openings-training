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
  descoberta: {
    nome: 'Ataque à descoberta',
    texto: 'Uma peça sai da frente e a que estava atrás passa a atacar. São duas ameaças numa só jogada.',
  },
  desvio: {
    nome: 'Desvio',
    texto: 'Uma peça defende algo importante. Obriga-a a sair dali, e a defesa cai.',
  },
  atracao: {
    nome: 'Atração',
    texto: 'Obrigas uma peça, muitas vezes o rei, a ir para uma casa má. Podes ter de dar uma peça para isso.',
  },
  'peca-presa': {
    nome: 'Peça presa',
    texto: 'Uma peça sem casas seguras para onde fugir. Quando a atacas, está perdida.',
  },
  'mate-em-3': {
    nome: 'Mate em 3',
    texto: 'Três jogadas seguidas com xeques ou ameaças, até o rei não ter saída.',
  },
  final: {
    nome: 'Final',
    texto: 'Com poucas peças, o rei também luta. Muitas vezes decide um peão a caminho da última fila.',
  },
};

/** O rating dos mais fáceis de cada tema. Abaixo disto, a base quase não tem nenhum que sirva. */
export const COMECA_EM: Record<Tema, number> = {
  ...{ 'peca-solta': 400, 'mate-em-1': 400, 'mate-em-2': 400, garfo: 400, cravada: 400 },
  ...{ descoberta: 600, final: 600, desvio: 800, 'peca-presa': 800, atracao: 1000, 'mate-em-3': 1000 },
};

const IDEIAS: Record<Tema, string> = {
  'peca-solta': 'Há uma peça do adversário mal defendida. Procura-a.',
  'mate-em-1': 'Há xeque-mate numa só jogada. Vê todos os xeques que podes dar.',
  'mate-em-2': 'Há xeque-mate em duas jogadas. Procura uma que deixe o rei quase sem saídas.',
  garfo: 'Procura uma jogada que ataque duas coisas ao mesmo tempo. Pode ser já, ou na jogada seguinte.',
  cravada: 'Há uma peça que não pode sair, porque atrás dela está outra mais valiosa. Aproveita.',
  descoberta: 'Tens uma peça à frente de outra tua. Se ela sair com uma ameaça, são dois ataques ao mesmo tempo.',
  desvio: 'Uma peça do adversário está a defender sozinha. Obriga-a a sair do sítio.',
  atracao: 'Obriga uma peça do adversário, talvez o rei, a ir para uma casa má. Podes ter de dar uma peça.',
  'peca-presa': 'Há uma peça do adversário quase sem casas para onde fugir. Procura-a.',
  'mate-em-3': 'Há xeque-mate em três jogadas. Começa pelos xeques e pelas ameaças mais fortes.',
  final: 'Há poucas peças. Vê que peões podem chegar ao fim e o que o teu rei pode fazer.',
};

/** A ideia do que falta jogar, sem dizer a jogada. */
export function ideiaDoPuzzle({ puzzle, certa, noInicio }: Resolucao): string {
  if (noInicio || !certa) return IDEIAS[puzzle.tema];
  if (certa.san.endsWith('#')) return 'Agora já há xeque-mate numa só jogada.';
  if (certa.san.includes('x')) return 'Agora há uma captura boa. Vê o que ficou mal defendido.';
  return certa.san.endsWith('+') ? 'Continua a atacar: há um xeque forte.' : 'Continua com a mesma ideia.';
}
