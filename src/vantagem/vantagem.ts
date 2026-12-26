import { MATE } from '../motor/uci.ts';
import type { Cor } from '../regras/jogo.ts';

/**
 * Quanto vale uma posição. Os `pontos` são centésimos de peão, sempre do ponto de vista das
 * brancas: assim o mesmo número serve para os dois lados.
 */

/** O motor dá os pontos do lado de quem joga. Serve para passar de um lado para o outro. */
export const doLado = (pontos: number, cor: Cor): number => (cor === 'brancas' ? pontos : 0 - pontos);

/** A partir daqui, os pontos querem dizer xeque-mate e não peões. */
const HA_MATE = MATE - 1000;
/** Para lá de 10 peões, a partida está ganha: mais um peão não muda nada. */
const GANHO = 1000;

/** Quantas jogadas faltam para o mate, ou null se não o houver. 0 quer dizer que já está feito. */
export const jogadasParaMate = (pontos: number): number | null =>
  Math.abs(pontos) >= HA_MATE ? MATE - Math.abs(pontos) : null;

/**
 * De 0 a 100: a probabilidade de ganhares. É a fórmula do Lichess, feita a partir de partidas
 * verdadeiras: https://lichess.org/page/accuracy
 */
export function probabilidade(pontos: number): number {
  const limitados = Math.max(-GANHO, Math.min(GANHO, pontos));
  return 100 / (1 + Math.exp(-0.00368208 * limitados));
}

/** Quem joga ainda tem entre 10% e 90% de hipóteses. Para lá disso, uma jogada quase não mexe, seja boa ou má. */
export const estaPorDecidir = (pontos: number): boolean => {
  const chance = probabilidade(pontos);
  return chance > 10 && chance < 90;
};

/** Em décimas de peão: é o que se lê no ecrã. */
export const emDecimas = (pontos: number): number => Math.round(pontos / 10);

/** "+1,3", "0,0", "−0,4" ou "mate em 3". Do teu lado: com + estás melhor. */
export function escreverVantagem(pontos: number): string {
  const mate = jogadasParaMate(pontos);
  if (mate === 0) return 'xeque-mate';
  if (mate !== null) return `mate em ${mate}`;
  const peoes = emDecimas(pontos) / 10;
  const sinal = peoes > 0 ? '+' : peoes < 0 ? '−' : '';
  return `${sinal}${Math.abs(peoes).toFixed(1).replace('.', ',')}`;
}

/** O mesmo, mas num mate diz também contra quem é: "mate em 3 contra ti". Com `dele`, os pontos são do lado dele. */
export const escreverComLado = (pontos: number, dele = false): string =>
  escreverVantagem(pontos) + (jogadasParaMate(pontos) !== null && pontos < 0 ? ` contra ${dele ? 'ele' : 'ti'}` : '');

export type Explicacao = (pontos: number) => string;

/** Em palavras, para quem ainda não sabe ler os números. Do teu lado. */
export function explicarVantagem(pontos: number): string {
  const mate = jogadasParaMate(pontos);
  if (mate !== null) return pontos > 0 ? 'a teu favor' : 'contra ti';
  const longeDoMeio = Math.abs(probabilidade(pontos) - 50);
  if (longeDoMeio < 7) return 'jogo igual';
  if (longeDoMeio >= 35) return pontos > 0 ? 'estás a ganhar' : 'estás a perder';
  return `estás ${longeDoMeio < 20 ? 'um pouco ' : ''}${pontos > 0 ? 'melhor' : 'pior'}`;
}
