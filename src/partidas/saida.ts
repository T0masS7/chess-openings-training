import { NIVEIS, type Nivel } from '../niveis/niveis.ts';
import type { Cor, Jogo, Lance } from '../regras/jogo.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import { posicoes, type JogadaDaLinha, type Linha } from '../repertorio/tipos.ts';

/** Onde a partida deixou de seguir as tuas linhas. */
export interface Saida {
  abertura: string;
  /** Quantas jogadas (tuas e dele) seguiram o repertório. */
  n: number;
  /** Quem jogou outra coisa. Null se a linha chegou ao fim ou se a partida acabou antes. */
  quem: 'tu' | 'adversario' | null;
  /** A jogada que saiu da linha. */
  lance?: Lance;
  /** O que o repertório jogava nessa posição. */
  esperadas: JogadaDaLinha[];
  /** Uma linha que passa por aqui, para a treinares. */
  linha: Linha;
}

/** A saída da abertura que acompanhou a partida durante mais tempo. Null se nenhuma a apanhou. */
export function saidaDoRepertorio(
  jogo: Jogo,
  cor: Cor,
  repertorios: ReadonlyMap<string, Repertorio>,
): Saida | null {
  const { chaves, historico } = jogo;
  let melhor: Saida | null = null;
  for (const [abertura, repertorio] of repertorios) {
    if (repertorio.linhas[0]?.cor !== cor) continue;
    // Compara posições: trocar a ordem das jogadas não é sair do repertório.
    const finais = new Map(repertorio.linhas.map((l) => [l.final, l]));
    const n = chaves.findLastIndex((c) => repertorio.jogadasEm(c).length > 0 || finais.has(c));
    // Tens de ter jogado pelo menos uma jogada da abertura.
    if (n < (cor === 'brancas' ? 1 : 2) || n <= (melhor?.n ?? 0)) continue;
    const esperadas = repertorio.jogadasEm(chaves[n]!);
    const lance = esperadas.length > 0 ? historico[n] : undefined;
    const linha =
      finais.get(chaves[n]!) ?? repertorio.linhas.find((l) => n === 0 || posicoes(l).includes(chaves[n]!))!;
    melhor = {
      abertura,
      n,
      quem: lance ? (lance.cor === cor ? 'tu' : 'adversario') : null,
      ...(lance && { lance }),
      esperadas,
      linha,
    };
  }
  return melhor;
}

/** Onde é que a app ensina a resposta dele: primeiro na mesma abertura, depois nas outras, pelo nível mais baixo. */
export function ondeHaResposta(
  todas: ReadonlyMap<string, Repertorio>,
  cor: Cor,
  chave: string,
  uci: string,
  mesma: string,
): { abertura: string; nivel: Nivel } | null {
  const lugares = [...todas].flatMap(([abertura, { linhas }]) => {
    const niveis = linhas
      .filter((l) => l.cor === cor && l.jogadas.some((j) => j.chave === chave && j.uci === uci))
      .map((l) => l.nivel ?? NIVEIS[0]);
    return niveis.length > 0 ? [{ abertura, nivel: Math.min(...niveis) as Nivel }] : [];
  });
  return (
    lugares.find((l) => l.abertura === mesma) ?? lugares.sort((a, b) => a.nivel - b.nivel)[0] ?? null
  );
}
