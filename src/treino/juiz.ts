import type { Motor } from '../motor/motor.ts';
import { Jogo } from '../regras/jogo.ts';

/** Abaixo disto, a jogada é boa: só não é a do teu repertório. Em centésimos de peão. */
export const LIMITE_ERRO = 50;
const PROFUNDIDADE = 14;
const TEMPO_MS = 3000;
/** A partir daqui a posição já está decidida e a diferença deixa de interessar. */
const DECIDIDO = 1000;

export interface Juizo {
  tipo: 'fora-do-repertorio' | 'erro';
  /** Quanto se perde em relação à melhor jogada, em centésimos de peão. */
  perda: number;
  /** Quanto vale a posição depois da jogada, do lado de quem a fez. */
  depois: number;
  /** A melhor resposta do adversário (SAN), se houver. */
  resposta?: string;
}

const limitar = (pontos: number) => Math.max(-DECIDIDO, Math.min(DECIDIDO, pontos));

/** Diz se uma jogada que não está no repertório é boa na mesma ou se é um erro. */
export async function julgarDesvio(
  motor: Motor,
  fenAntes: string,
  uci: string,
  sinal?: AbortSignal,
): Promise<Juizo> {
  const depois = new Jogo(fenAntes);
  depois.jogarUci(uci);
  const limites = { profundidade: PROFUNDIDADE, tempoMs: TEMPO_MS };
  const [melhor] = await motor.analisar({ fen: fenAntes, ...limites }, sinal);
  if (melhor?.uci === uci) return { tipo: 'fora-do-repertorio', perda: 0, depois: melhor.pontos };
  const [resposta] = await motor.analisar({ fen: depois.fen, ...limites }, sinal);
  if (!melhor || !resposta) throw new Error('O motor não deu uma avaliação.');

  const perda = Math.max(0, limitar(melhor.pontos) + limitar(resposta.pontos));
  const lance = resposta.uci ? depois.jogarUci(resposta.uci) : null;
  return {
    tipo: perda < LIMITE_ERRO ? 'fora-do-repertorio' : 'erro',
    perda,
    depois: 0 - resposta.pontos,
    ...(lance && { resposta: lance.san }),
  };
}
