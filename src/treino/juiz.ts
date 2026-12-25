import type { Motor } from '../motor/motor.ts';
import { Jogo } from '../regras/jogo.ts';
import { PRIMEIRA_A_MOSTRAR } from '../vantagem/avaliador.ts';
import { eErro, efeitoDe, type Efeito } from '../vantagem/efeito.ts';

const PROFUNDIDADE = 14;
const TEMPO_MS = 3000;

export interface Juizo {
  efeito: Efeito;
  /** O que valia a posição antes e depois da jogada, do lado de quem a fez. */
  antes: number;
  depois: number;
  /** A melhor resposta do adversário (SAN), se houver. */
  resposta?: string;
}

/** Diz se uma jogada que não está no repertório é boa na mesma ou se é um erro. */
export async function julgarJogada(
  motor: Motor,
  fenAntes: string,
  uci: string,
  sinal?: AbortSignal,
  /** Recebe o que a jogada vale, do lado de quem a fez, com as contas ainda a meio. */
  aoVer?: (pontos: number) => void,
): Promise<Juizo> {
  const depois = new Jogo(fenAntes);
  depois.jogarUci(uci);
  const limites = { profundidade: PROFUNDIDADE, tempoMs: TEMPO_MS };
  const [melhor] = await motor.analisar({ fen: fenAntes, ...limites }, sinal);
  if (melhor?.uci === uci) return { efeito: 'otima', antes: melhor.pontos, depois: melhor.pontos };
  const [resposta] = await motor.analisar(
    {
      ...{ fen: depois.fen, ...limites },
      aoVer: ({ pontos }, profundidade) => {
        if (profundidade >= PRIMEIRA_A_MOSTRAR) aoVer?.(0 - pontos);
      },
    },
    sinal,
  );
  if (!melhor || !resposta) throw new Error('O motor não deu uma avaliação.');

  const pontos = { antes: melhor.pontos, depois: 0 - resposta.pontos };
  const lance = resposta.uci ? depois.jogarUci(resposta.uci) : null;
  return {
    efeito: efeitoDe(pontos.antes, pontos.depois),
    ...pontos,
    ...(lance && { resposta: lance.san }),
  };
}

/** Uma imprecisão já conta como erro no treino: há uma jogada melhor para aprender. */
export const contaComoErro = ({ efeito }: Juizo): boolean => eErro(efeito);
