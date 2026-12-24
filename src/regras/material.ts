import type { Cor } from './jogo.ts';
import { Jogo } from './jogo.ts';
import { ganhoAoComer, pecasDe, VALOR } from './perigo.ts';

/** Quantos peões de material tem este lado a mais. Negativo se tiver a menos. */
export const materialAMais = (fen: string, cor: Cor): number =>
  pecasDe(fen).reduce((soma, p) => soma + (p.cor === cor ? VALOR[p.peca] : -VALOR[p.peca]), 0);

/** O mesmo, depois de jogar esta sequência (UCI) e de acabar a troca que lá ficar a meio. */
export function materialDepois(fen: string, sequencia: readonly string[], cor: Cor): number {
  const jogo = new Jogo(fen);
  for (const uci of sequencia) if (jogo.fim || !jogo.jogarUci(uci)) break;
  const ultima = jogo.historico.at(-1);
  const falta = ultima?.captura && !jogo.fim ? Math.max(0, ganhoAoComer(jogo.fen, ultima.para)) : 0;
  return materialAMais(jogo.fen, cor) + (jogo.vez === cor ? falta : -falta);
}
