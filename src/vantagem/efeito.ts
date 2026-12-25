import type { Cor, Jogo, Lance } from '../regras/jogo.ts';
import type { Avaliada } from './avaliacoes.ts';
import { classeDe, type Classe } from './classe.ts';
import { doLado, emDecimas, jogadasParaMate, probabilidade } from './vantagem.ts';

/** O efeito que uma jogada tem na tua vantagem. A neutra perde muito, mas numa partida que já estava decidida. */
export type Efeito = 'otima' | 'boa' | 'neutra' | 'imprecisa' | 'erro' | 'erro-grave';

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
/** E quem perde isto não jogou bem, mesmo que não mude nada. Em décimas de peão, como se lê no ecrã. */
const DOIS_PEOES = 20;

export function efeitoDe(antes: number, depois: number): Efeito {
  const perda = probabilidade(antes) - probabilidade(depois);
  const efeito = LIMITES.find(([, limite]) => perda < limite)?.[0] ?? 'erro-grave';
  if (!eBoa(efeito)) return efeito;
  // Com a partida já decidida, a probabilidade quase não mexe. O mate e os peões continuam a contar.
  if (levaMate(depois) && !levaMate(antes)) return 'imprecisa';
  if (emDecimas(antes) - emDecimas(depois) >= DOIS_PEOES) return 'neutra';
  if (efeito === 'otima' && jogadasParaMate(antes) === null && antes - depois > UM_PEAO) return 'boa';
  return efeito;
}

/** O adversário tem um xeque-mate forçado? Com os pontos do teu lado. */
export const levaMate = (pontos: number): boolean => pontos < 0 && jogadasParaMate(pontos) !== null;

export const eBoa = (efeito: Efeito): boolean => efeito === 'otima' || efeito === 'boa';

/** Havia uma jogada melhor para aprender. Uma neutra não é boa, mas também não é um erro. */
export const eErro = (efeito: Efeito): boolean => !eBoa(efeito) && efeito !== 'neutra';

/** Uma jogada, com o que valia o jogo antes e depois. Do lado de quem a fez. */
export interface JogadaAvaliada {
  /** Quantas jogadas estão feitas depois desta. */
  n: number;
  lance: Lance;
  antes: number;
  depois: number;
  efeito: Efeito;
  /** O que se diz dela: é daqui que saem o ícone no tabuleiro e o texto por baixo. */
  classe: Classe;
}

/**
 * O que valeu a jogada `n`, com as contas da posição antes e depois dela. As da teoria nunca são um erro: o motor às
 * vezes prefere outra por pouco.
 */
export function avaliarJogada(n: number, lance: Lance, antes: Avaliada, depois: Avaliada, daTeoria: boolean): JogadaAvaliada {
  const [a, d] = [doLado(antes.pontos, lance.cor), doLado(depois.pontos, lance.cor)];
  // A melhor jogada do motor é sempre ótima, mesmo que as contas seguintes mudem um pouco.
  const doMotor = antes.melhor === lance.uci ? 'otima' : efeitoDe(a, d);
  const efeito = daTeoria && !eBoa(doMotor) ? 'boa' : doMotor;
  return { n, lance, antes: a, depois: d, efeito, classe: classeDe(efeito, lance.uci, antes.melhor, daTeoria) };
}

/** As tuas jogadas já avaliadas. As do repertório são teoria. */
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
    return [avaliarJogada(i + 1, lance, antes, depois, doRepertorio(chaves[i]!, lance.uci))];
  });
}
