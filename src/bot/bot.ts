import type { Motor } from '../motor/motor.ts';
import type { Avaliacao } from '../motor/uci.ts';
import type { Jogo, LancePossivel, Peca } from '../regras/jogo.ts';
import type { Aleatorio } from './bot-repertorio.ts';
import type { Descuido, Nivel } from './niveis.ts';

/**
 * Bot com a força que lhe pedirem.
 *
 * Nos níveis mais altos é o próprio Stockfish a jogar mais fraco (`UCI_Elo`), o que só existe a
 * partir de 1320. Abaixo disso, erra como um jogador fraco. Quando está atento, escolhe entre as
 * boas jogadas do Stockfish. Quando se distrai, só olha para a sua própria jogada: come o que
 * puder, dá xeques e desenvolve peças, sem reparar que deixou uma peça por defender, que a casa
 * está atacada ou que havia uma ameaça.
 */

const VALOR: Record<Peca, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const CENTRO = new Set(['d4', 'e4', 'd5', 'e5']);
const ALEM_DISTO_E_IGUAL = 1500;

/** O mínimo que o `UCI_Elo` do Stockfish aceita. */
const UCI_ELO_MINIMO = 1320;
/**
 * O Stockfish não fica mais forte aos poucos: de vez em quando dá um salto (de 1400 para 1450, por
 * exemplo, ganha uns 300 pontos). A sortear à volta do valor pedido em cada jogada, os saltos
 * espalham-se.
 */
const VARIACAO = 100;

/** O que uma jogada parece valer a quem não pensa na resposta do adversário. */
export function atracao(lance: LancePossivel): number {
  const { peca, para, de, san } = lance;
  const primeiraFila = lance.cor === 'brancas' ? '1' : '8';
  let pontos = 0;
  if (lance.captura) pontos += VALOR[lance.captura] + 0.5;
  if (lance.promocao) pontos += VALOR[lance.promocao];
  if (san.includes('#')) pontos += 100;
  else if (san.includes('+')) pontos += 0.8;
  if (lance.roque) pontos += 1.5;
  if (CENTRO.has(para)) pontos += 0.5;
  if ((peca === 'n' || peca === 'b') && de[1] === primeiraFila) pontos += 0.9;
  if (peca === 'k' && !lance.roque) pontos -= 1;
  if (peca !== 'p' && para[1] === primeiraFila && !lance.roque) pontos -= 0.6;
  if (peca === 'n' && (para[0] === 'a' || para[0] === 'h')) pontos -= 0.4;
  return pontos;
}

const limitar = (pontos: number) =>
  Math.max(-ALEM_DISTO_E_IGUAL, Math.min(ALEM_DISTO_E_IGUAL, pontos));

/** Escolhe um lance a partir das avaliações de todas as jogadas legais. */
export function escolherLance(
  possiveis: readonly LancePossivel[],
  avaliacoes: readonly Avaliacao[],
  nivel: Descuido,
  aleatorio: Aleatorio = Math.random,
): string {
  const melhor = Math.max(...avaliacoes.map((a) => limitar(a.pontos)));
  const perdas = new Map(avaliacoes.map((a) => [a.uci, melhor - limitar(a.pontos)]));

  if (aleatorio() < nivel.distracao) {
    const tentadoras = possiveis
      .filter((l) => (perdas.get(l.uci) ?? Infinity) <= nivel.perdaMaxima)
      .map((l) => ({ uci: l.uci, pontos: atracao(l) + aleatorio() * nivel.confusao }))
      .sort((a, b) => b.pontos - a.pontos);
    if (tentadoras[0]) return tentadoras[0].uci;
  }

  // Atento: quanto pior a jogada, menos provável é escolhê-la.
  const pesos = [...perdas].map(([uci, perda]) => ({ uci, peso: Math.exp(-perda / nivel.hesitacao) }));
  let sorte = aleatorio() * pesos.reduce((soma, p) => soma + p.peso, 0);
  for (const { uci, peso } of pesos) if ((sorte -= peso) < 0) return uci;
  return pesos[0]!.uci;
}

export class Bot {
  #motor: Motor;
  #aleatorio: Aleatorio;

  constructor(motor: Motor, aleatorio: Aleatorio = Math.random) {
    this.#motor = motor;
    this.#aleatorio = aleatorio;
  }

  async pensar(jogo: Jogo, nivel: Nivel, sinal?: AbortSignal): Promise<string> {
    if ('uciElo' in nivel) {
      return this.#motor.jogar(
        { ...jogo.percurso, elo: this.#sortearElo(nivel.uciElo), profundidade: nivel.profundidade, tempoMs: 2000 },
        sinal,
      );
    }
    const possiveis = jogo.possiveis;
    const avaliacoes = await this.#motor.analisar(
      { fen: jogo.fen, profundidade: nivel.profundidade, jogadas: possiveis.length, tempoMs: 2000 },
      sinal,
    );
    return escolherLance(possiveis, avaliacoes, nivel, this.#aleatorio);
  }

  #sortearElo(elo: number): number {
    return Math.max(UCI_ELO_MINIMO, Math.round(elo + (this.#aleatorio() * 2 - 1) * VARIACAO));
  }
}
