import type { Cor, Jogo, Lance } from '../regras/jogo.ts';
import type { Avaliada } from './avaliacoes.ts';
import { doLado, jogadasParaMate, probabilidade } from './vantagem.ts';

/** O efeito que uma jogada tem na tua vantagem. */
export type Efeito = 'otima' | 'boa' | 'imprecisa' | 'erro' | 'erro-grave';

/**
 * Quanto se pode perder em cada um, em pontos da probabilidade de vitória (de 0 a 100). Perder um
 * peão num jogo igual pesa muito; com uma torre a mais, quase nada. Os limites de 5, 10 e 15 são
 * os do Lichess.
 */
const LIMITES: readonly [Efeito, number][] = [
  ['otima', 2],
  ['boa', 5],
  ['imprecisa', 10],
  ['erro', 15],
];

/** Quem perde mais do que um peão pode ter jogado bem, mas nunca jogou o melhor. */
const UM_PEAO = 100;

export function efeitoDe(antes: number, depois: number): Efeito {
  const perda = probabilidade(antes) - probabilidade(depois);
  const efeito = LIMITES.find(([, limite]) => perda < limite)?.[0] ?? 'erro-grave';
  // Com a partida já decidida, a probabilidade quase não mexe. Estas duas continuam a contar.
  if (eBoa(efeito) && levaMate(depois) && !levaMate(antes)) return 'imprecisa';
  if (efeito === 'otima' && jogadasParaMate(antes) === null && antes - depois > UM_PEAO) return 'boa';
  return efeito;
}

/** O adversário tem um xeque-mate forçado? Com os pontos do teu lado. */
export const levaMate = (pontos: number): boolean => pontos < 0 && jogadasParaMate(pontos) !== null;

export const eBoa = (efeito: Efeito): boolean => efeito === 'otima' || efeito === 'boa';

/** Uma jogada tua, com o que valia o jogo antes e depois. Do teu lado. */
export interface JogadaAvaliada {
  /** Quantas jogadas estão feitas depois desta. */
  n: number;
  lance: Lance;
  antes: number;
  depois: number;
  efeito: Efeito;
}

/**
 * As tuas jogadas já avaliadas. As do repertório nunca aparecem como erro: são teoria, e o motor
 * às vezes prefere outra por pouco.
 */
export function jogadasAvaliadas(
  jogo: Jogo,
  cor: Cor,
  vantagens: readonly (Avaliada | undefined)[],
  doRepertorio: (chave: string, uci: string) => boolean,
): JogadaAvaliada[] {
  const { chaves } = jogo;
  return jogo.historico.flatMap((lance, i) => {
    const [antes, depois] = [vantagens[i], vantagens[i + 1]];
    if (lance.cor !== cor || !antes || !depois) return [];
    const [a, d] = [doLado(antes.pontos, cor), doLado(depois.pontos, cor)];
    // A melhor jogada do motor é sempre ótima, mesmo que as contas seguintes mudem um pouco.
    const efeito = antes.melhor === lance.uci ? 'otima' : efeitoDe(a, d);
    const conhecida = doRepertorio(chaves[i]!, lance.uci);
    return [{ n: i + 1, lance, antes: a, depois: d, efeito: conhecida && !eBoa(efeito) ? 'boa' : efeito }];
  });
}
