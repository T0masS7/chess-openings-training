import { MATE } from '../motor/uci.ts';
import { chaveDaPosicao, type Jogo } from '../regras/jogo.ts';
import type { Avaliacoes, Avaliada } from './avaliacoes.ts';
import { doLado } from './vantagem.ts';

/** A avaliação de cada posição do jogo, a começar na inicial. O que ainda não se sabe fica vazio. */
export function vantagens(jogo: Jogo, avaliacoes: Avaliacoes): (Avaliada | undefined)[] {
  const chaves = [chaveDaPosicao(jogo.percurso.fen), ...jogo.posicoes];
  const todas = chaves.map((chave) => avaliacoes.ler(chave));
  const { fim } = jogo;
  // Um mate ou um empate não se perguntam ao motor. E um empate só vale para esta partida.
  if (fim) todas[todas.length - 1] = { pontos: fim.vencedor ? doLado(MATE, fim.vencedor) : 0 };
  return todas;
}
