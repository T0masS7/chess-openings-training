import { doLado, probabilidade } from '../vantagem/vantagem.ts';
import type { PartidaGuardada } from './partida-guardada.ts';

/**
 * A que nível se joga como tu jogaste. Vem de 1000 partidas rápidas do Lichess (500 a 2500), analisadas com a
 * mesma análise da app: `npm run calibrar` mede-as e `npm run ajustar-rating` escreve os números de baixo. As
 * contas procuram o nível em que uma partida destas é a típica. Explicado em docs/NIVEIS.md.
 */

/** Com menos jogadas tuas do que isto, a partida não diz nada sobre o teu nível. */
export const JOGADAS_PARA_RATING = 15;
/** Quantas partidas entram na média. */
export const PARTIDAS_NA_MEDIA = 10;
/** O começo são as tuas primeiras 12 jogadas: é a parte que mais muda de nível para nível. */
const MEIAS_JOGADAS_DO_COMECO = 24;

export interface JogadaMedida {
  /** Quantas meias-jogadas estavam feitas antes desta. */
  i: number;
  /** Em centésimos de peão, do lado de quem a fez. */
  antes: number;
  depois: number;
}

/** Quanto se perdeu em média por jogada, em pontos da probabilidade de vitória, já em escala logarítmica. */
export interface Medidas {
  /** Nas primeiras 12 jogadas. */
  comeco: number;
  /** Com o jogo por decidir. */
  porDecidir: number;
}

const media = (valores: readonly number[]): number => valores.reduce((a, b) => a + b, 0) / valores.length;

/** Null se o jogo se decidiu logo: já não dá para saber. */
export function medir(jogadas: readonly JogadaMedida[]): Medidas | null {
  const contas = jogadas.map(({ i, antes, depois }) => {
    const chance = probabilidade(antes);
    return { i, chance, perdeu: Math.max(0, chance - probabilidade(depois)) };
  });
  const comeco = contas.filter(({ i }) => i < MEIAS_JOGADAS_DO_COMECO);
  const porDecidir = contas.filter(({ chance }) => chance > 10 && chance < 90);
  if (comeco.length === 0 || porDecidir.length < 4) return null;
  return {
    comeco: Math.log(1 + media(comeco.map((c) => c.perdeu))),
    porDecidir: Math.log(3 + media(porDecidir.map((c) => c.perdeu))),
  };
}

/** Achados por `npm run ajustar-rating`. */
export const PESOS = { base: 4610, comeco: -914, porDecidir: -920 };
/** Em 2 de cada 3 partidas, a falha foi menor do que isto. Medido em partidas que não entraram nas contas. */
export const FALHA_NUMA_PARTIDA = 550;
/** O mesmo, na média de 10 partidas. */
export const FALHA_NA_MEDIA = 250;
/** Se uma só partida falhar por mais do que isto, o que se destaca é a média. */
const FALHA_ACEITAVEL = 300;
export const DESTACA_A_MEDIA = FALHA_NUMA_PARTIDA > FALHA_ACEITAVEL;

/** Na escala do Lichess, antes de arredondar. */
export function noLichess({ comeco, porDecidir }: Medidas): number {
  return Math.max(500, Math.min(2500, PESOS.base + PESOS.comeco * comeco + PESOS.porDecidir * porDecidir));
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

const noChessCom = (medidas: Medidas): number => Math.max(100, paraChessCom(noLichess(medidas)));

/**
 * As medidas da tua partida. Null se não der para saber: é curta, tiveste
 * ajuda, ou o começo veio feito da linha que estavas a treinar.
 */
function medirPartida({ analise, cor, desde, comAjuda }: Medivel): Medidas | null {
  if (!analise || comAjuda || desde) return null;
  const { pontos } = analise;
  const tuas = pontos.slice(1).flatMap((depois, i): JogadaMedida[] => {
    if ((i % 2 === 0) !== (cor === 'brancas')) return [];
    return [{ i, antes: doLado(pontos[i]!, cor), depois: doLado(depois, cor) }];
  });
  return tuas.length < JOGADAS_PARA_RATING ? null : medir(tuas);
}

/** Cerca de que nível foi a tua partida, na escala do Chess.com. Null se não der para saber. */
export function ratingDaPartida(partida: Medivel): number | null {
  const medidas = medirPartida(partida);
  return medidas && noChessCom(medidas);
}

type Medivel = Pick<PartidaGuardada, 'analise' | 'cor' | 'desde' | 'comAjuda'>;

export interface MediaDoRating {
  valor: number;
  partidas: number;
}

/**
 * O nível de várias partidas juntas. Primeiro faz-se a média do que se mediu e só depois se procura o nível: uma
 * partida muito má não desce abaixo do mínimo da escala, e a média dos níveis ficava sempre alta demais.
 */
export const nivelDeVarias = (todas: readonly Medidas[]): number =>
  noChessCom({ comeco: media(todas.map((m) => m.comeco)), porDecidir: media(todas.map((m) => m.porDecidir)) });

/** O das tuas últimas partidas que dão para isto, da mais nova para a mais antiga. */
export function mediaDoRating(partidas: readonly PartidaGuardada[]): MediaDoRating | null {
  const medidas = partidas
    .map(medirPartida)
    .filter((m) => m !== null)
    .slice(0, PARTIDAS_NA_MEDIA);
  return medidas.length === 0 ? null : { valor: nivelDeVarias(medidas), partidas: medidas.length };
}

/** Às centenas: mais do que isso era fingir que se sabe. */
export const cercaDe = (rating: number): number => Math.round(rating / 100) * 100;
