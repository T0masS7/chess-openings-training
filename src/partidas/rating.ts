import { estaPorDecidir, probabilidade } from '../vantagem/vantagem.ts';
import { CALIBRACAO, PRECISAO_NORMAL } from './calibracao.ts';

/**
 * A que nível jogas. Uma partida sozinha diz pouco, por isso parte-se do nível que já se conhece, e o que jogaste puxa
 * esse número: uma partida puxa pouco, dez puxam muito. Só contam as tuas jogadas com a partida por decidir e fora das
 * tuas linhas. Tudo na escala do Chess.com. Explicado em docs/NIVEIS.md.
 */

/** Com menos jogadas que contam do que isto, a partida é curta: não mostra Elo, mas pesa na média das últimas. */
export const JOGADAS_PARA_ELO = 12;
/** A média vai até à 10.ª partida completa. */
export const PARTIDAS_NA_MEDIA = 10;
/** Com menos partidas completas do que isto, só se diz um intervalo. */
export const PARTIDAS_PARA_UM_NUMERO = 5;
/** Cada partida puxa o Elo, no máximo, isto. */
const MAXIMO_POR_PARTIDA = 100;
/** Abaixo disto não há Elo no Chess.com. */
export const MINIMO = 100;

/** O que se mediu numa partida tua. */
export interface Medida {
  /** Quantas jogadas contam. */
  jogadas: number;
  /** Quanto perdeste em média em cada uma, em escala logarítmica: um erro enorme não apaga o resto. */
  perda: number;
}

/** De onde se parte para achar o teu nível. */
export interface NivelConhecido {
  valor: number;
  /** Quanto pode estar errado, para um lado e para o outro. */
  incerteza: number;
  de: 'partida' | 'adversario' | 'importadas' | 'escolhido' | 'bot';
}

export interface NivelJogado {
  valor: number;
  /** O intervalo, em 2 de cada 3 vezes. */
  entre: readonly [number, number];
  /** Quantas partidas entraram, e quantas delas são completas. */
  partidas: number;
  completas: number;
}

/** O que perdeste nas jogadas com a partida por decidir. Os pontos são de quem jogou. Null se não houver nenhuma. */
export function medir(jogadas: readonly { antes: number; depois: number }[]): Medida | null {
  const contam = jogadas.filter(({ antes }) => estaPorDecidir(antes));
  if (contam.length === 0) return null;
  const perdas = contam.map(({ antes, depois }) => Math.log1p(Math.max(0, probabilidade(antes) - probabilidade(depois))));
  return { jogadas: contam.length, perda: perdas.reduce((a, b) => a + b, 0) / contam.length };
}

const { base, porNivel, entrePessoas, entrePartidas, entreJogadas } = CALIBRACAO;
/** O nível em que esta perda é a mais normal. Pode sair da escala: numa só partida, é o que acontece muitas vezes. */
const nivelDa = (perda: number): number => (perda - base) / porNivel;
/** Quanto uma partida foge do nível de quem a jogou: quanto menos jogadas, mais foge. */
const foge = ({ jogadas }: Medida): number => entrePartidas + entreJogadas / jogadas;

export const eCompleta = ({ jogadas }: Medida): boolean => jogadas >= JOGADAS_PARA_ELO;

/**
 * As que entram na média, da mais nova para a mais antiga: até à 10.ª completa, com as curtas que houver pelo meio. Só
 * pede as que precisa, porque medir uma partida demora.
 */
export function asDaMedia(medidas: Iterable<Medida | null>): Medida[] {
  const quais: Medida[] = [];
  for (const m of medidas) {
    if (m) quais.push(m);
    if (quais.filter(eCompleta).length >= PARTIDAS_NA_MEDIA) break;
  }
  return quais;
}

/** O que as jogadas dizem sozinhas, sem o nível conhecido: o valor, e quanto falha. */
export function soPelasJogadas(medidas: readonly Medida[]): { valor: number; falha: number } {
  const pesos = medidas.map((m) => 1 / foge(m));
  const total = pesos.reduce((a, b) => a + b, 0);
  const perda = medidas.reduce((soma, m, i) => soma + pesos[i]! * m.perda, 0) / total;
  return { valor: nivelDa(perda), falha: Math.sqrt(entrePessoas + 1 / total) / Math.abs(porNivel) };
}

/** O teu nível, a partir do que já se conhecia e das partidas dadas. Null se não houver nenhuma. */
export function nivelJogado(medidas: Iterable<Medida | null>, conhecido: Pick<NivelConhecido, 'valor' | 'incerteza'>): NivelJogado | null {
  const quais = asDaMedia(medidas);
  if (quais.length === 0) return null;
  const { falha } = soPelasJogadas(quais);
  const [sabia, jogou] = [conhecido.incerteza ** 2, falha ** 2];
  /** Quanto pesa o que jogaste, de 0 a 1. */
  const puxa = sabia / (sabia + jogou);
  const total = quais.reduce((soma, m) => soma + 1 / foge(m), 0);
  const valor = quais.reduce((ja, m) => {
    const parte = (puxa * (nivelDa(m.perda) - conhecido.valor)) / foge(m) / total;
    return ja + Math.max(-MAXIMO_POR_PARTIDA, Math.min(MAXIMO_POR_PARTIDA, parte));
  }, conhecido.valor);
  const margem = Math.sqrt(puxa * jogou);
  const naEscala = (n: number) => Math.max(MINIMO, n);
  return {
    valor: naEscala(valor),
    entre: [naEscala(valor - margem), naEscala(valor + margem)],
    partidas: quais.length,
    completas: quais.filter(eCompleta).length,
  };
}

export type ComoCorreu = 'abaixo' | 'dentro' | 'acima';

/** Como correu uma partida, só pelas jogadas dela. Se a diferença for menor do que a falha da conta, está dentro. */
export function comoCorreu(medida: Medida, { valor }: Pick<NivelConhecido, 'valor'>): ComoCorreu | null {
  if (!eCompleta(medida)) return null;
  const desta = soPelasJogadas([medida]);
  const diferenca = desta.valor - valor;
  return Math.abs(diferenca) < desta.falha ? 'dentro' : diferenca < 0 ? 'abaixo' : 'acima';
}

/** A precisão mais normal num nível, com a partida por decidir. */
export function precisaoNormalAos(nivel: number): number {
  const seguinte = PRECISAO_NORMAL.findIndex(([n]) => nivel < n);
  const i = Math.max(1, seguinte < 0 ? PRECISAO_NORMAL.length - 1 : seguinte);
  const [[n1, p1], [n2, p2]] = [PRECISAO_NORMAL[i - 1]!, PRECISAO_NORMAL[i]!];
  // Fora da tabela, fica-se pela ponta mais perto.
  const parte = Math.max(0, Math.min(1, (nivel - n1) / (n2 - n1)));
  return p1 + parte * (p2 - p1);
}

/** Os mesmos jogadores nas duas escalas, pelas faixas de docs/NIVEIS.md. É uma estimativa. */
const LICHESS_E_CHESS_COM: readonly (readonly [number, number])[] = [
  [850, 400],
  [1125, 700],
  [1375, 1000],
  [1700, 1500],
  [2150, 2000],
];

/** O Lichess dá números mais altos do que o Chess.com. Fora da tabela, segue a direção da ponta mais perto. */
export function paraChessCom(lichess: number): number {
  const seguinte = LICHESS_E_CHESS_COM.findIndex(([l]) => lichess < l);
  const i = Math.max(1, seguinte < 0 ? LICHESS_E_CHESS_COM.length - 1 : seguinte);
  const [[l1, c1], [l2, c2]] = [LICHESS_E_CHESS_COM[i - 1]!, LICHESS_E_CHESS_COM[i]!];
  return c1 + ((lichess - l1) * (c2 - c1)) / (l2 - l1);
}
