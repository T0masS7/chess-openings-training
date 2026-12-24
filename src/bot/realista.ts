import type { Motor } from '../motor/motor.ts';
import type { Avaliacao } from '../motor/uci.ts';
import type { Nivel } from '../niveis/niveis.ts';
import { fasesDe } from '../partidas/fases.ts';
import { Jogo, type LancePossivel } from '../regras/jogo.ts';
import { probabilidade } from '../vantagem/vantagem.ts';
import type { Aleatorio } from './bot-repertorio.ts';
import { atracao } from './bot.ts';
import { escolherDoLivro, lerLivro, noLivro, type PosicaoDoLivro } from './livro.ts';
import { perdaAoCalhas, type Perfil } from './perfil.ts';

/**
 * Um adversário que joga como os jogadores de uma faixa. Abre com o que eles jogam, tantas vezes como eles. Depois, em
 * cada jogada, tira à sorte quanto é que eles perdem numa situação como esta, e escolhe uma jogada que perca isso.
 * Entre as que servem, prefere a que parece mais natural: comer, dar xeque, tirar as peças.
 */
export interface Feitio {
  livro: PosicaoDoLivro;
  perfil: Perfil;
}

const PROFUNDIDADE = 8;
/** A partir daqui, o que o outro perdeu conta como um erro. */
const ERRO = 10;
/** Até onde uma jogada pode ficar da perda sorteada, em pontos de probabilidade e em parte dela. */
const [FOLGA, FOLGA_EM_PARTE] = [2, 0.3];
/** Quanto pesa uma jogada parecer natural, e quanto pesam os centésimos de peão. */
const [PESO_DO_NATURAL, CENTESIMOS] = [0.5, 60];
/** Para lá de 15 peões, mais material não muda nada. */
const IGUAL = 1500;

const LIVROS: Record<Nivel, () => Promise<{ default: { livro: string } }>> = {
  400: () => import('./livro/faixa-400.json'),
  700: () => import('./livro/faixa-700.json'),
  1000: () => import('./livro/faixa-1000.json'),
  1500: () => import('./livro/faixa-1500.json'),
  2000: () => import('./livro/faixa-2000.json'),
};

/** Só se carrega quando se vai jogar contra ele. Também está disponível sem internet. */
export async function carregarFeitio(nivel: Nivel): Promise<Feitio> {
  const [{ default: faixa }, { default: perfis }] = await Promise.all([LIVROS[nivel](), import('./livro/perfis.json')]);
  return { livro: lerLivro(faixa.livro), perfil: perfis[nivel] };
}

/** Entre as jogadas que perdem mais ou menos `perda`, uma que pareça natural. */
export function escolherComPerda(
  possiveis: readonly LancePossivel[],
  avaliacoes: readonly Avaliacao[],
  perda: number,
  aleatorio: Aleatorio,
): string {
  const melhor = Math.max(...avaliacoes.map((a) => a.pontos));
  const naturais = new Map(possiveis.map((l) => [l.uci, atracao(l)]));
  const contas = avaliacoes.map(({ uci, pontos }) => ({ uci, pontos, perde: probabilidade(melhor) - probabilidade(pontos) }));
  const perto = Math.min(...contas.map((c) => Math.abs(c.perde - perda)));
  const servem = contas.filter((c) => Math.abs(c.perde - perda) <= Math.max(perto, FOLGA + perda * FOLGA_EM_PARTE));
  const pesos = servem.map(({ uci, pontos, perde }) => {
    const longe = Math.abs(perde - perda) / (FOLGA + perda * FOLGA_EM_PARTE);
    // Já ganho ou já perdido, a probabilidade mal mexe: contam os peões, senão nunca mais acabava a partida.
    const peoes = perda <= FOLGA ? Math.min(IGUAL, melhor - pontos) / CENTESIMOS : 0;
    return Math.exp((naturais.get(uci) ?? 0) * PESO_DO_NATURAL - longe - peoes);
  });
  let sorte = aleatorio() * pesos.reduce((soma, p) => soma + p, 0);
  for (const [i, peso] of pesos.entries()) if ((sorte -= peso) < 0) return servem[i]!.uci;
  return servem[0]!.uci;
}

export class Realista {
  #motor: Motor;
  #feitio: Feitio;
  #aleatorio: Aleatorio;

  constructor(motor: Motor, feitio: Feitio, aleatorio: Aleatorio = Math.random) {
    this.#motor = motor;
    this.#feitio = feitio;
    this.#aleatorio = aleatorio;
  }

  async pensar(jogo: Jogo, sinal?: AbortSignal): Promise<string> {
    const possiveis = jogo.possiveis;
    // O livro conta as partidas desde a posição inicial. Numa que começa a meio, diria a 1.ª jogada de uma partida nova.
    const daqui = jogo.vista(0).fen === new Jogo().fen && noLivro(this.#feitio.livro, jogo.historico.map((l) => l.san));
    const san = daqui && escolherDoLivro(daqui, this.#aleatorio);
    const doLivro = possiveis.find((l) => l.san === san);
    if (doLivro) return doLivro.uci;

    const avaliacoes = await this.#motor.analisar({ fen: jogo.fen, profundidade: PROFUNDIDADE, jogadas: possiveis.length, tempoMs: 2500 }, sinal);
    const agora = probabilidade(Math.max(...avaliacoes.map((a) => a.pontos)));
    const perda = perdaAoCalhas(
      this.#feitio.perfil,
      { fase: fasesDe(jogo.chaves).at(-1)!, probabilidade: agora, depoisDeErro: await this.#erraste(jogo, agora, sinal) },
      this.#aleatorio(),
    );
    return escolherComPerda(possiveis, avaliacoes, perda, this.#aleatorio);
  }

  /** A tua última jogada foi um erro? `agora` é a probabilidade dele, já depois dela. */
  async #erraste(jogo: Jogo, agora: number, sinal?: AbortSignal): Promise<boolean> {
    const n = jogo.historico.length;
    if (n === 0) return false;
    const [antes] = await this.#motor.analisar({ fen: jogo.vista(n - 1).fen, profundidade: PROFUNDIDADE, tempoMs: 1000 }, sinal);
    return antes !== undefined && probabilidade(antes.pontos) - (100 - agora) >= ERRO;
  }
}
