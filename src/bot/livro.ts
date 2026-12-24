import type { Aleatorio } from './bot-repertorio.ts';

/** Uma posição do livro: o que lá se joga e quantas vezes em cada 100. */
export interface PosicaoDoLivro {
  jogadas: { san: string; vezes: number; depois: PosicaoDoLivro | null }[];
}

/**
 * Lê o livro feito por scripts/livro.ts. `(e4 67(…),d4 26)` são as jogadas de uma posição, com o que vem a seguir a
 * cada uma. `=12` é a 12.ª posição já lida: chega-se lá por outra ordem.
 */
export function lerLivro(texto: string): PosicaoDoLivro {
  const lidas: PosicaoDoLivro[] = [];
  let i = 0;
  const ate = (fim: RegExp): string => {
    const inicio = i;
    while (i < texto.length && !fim.test(texto[i]!)) i++;
    return texto.slice(inicio, i);
  };
  function posicao(): PosicaoDoLivro {
    const esta: PosicaoDoLivro = { jogadas: [] };
    lidas.push(esta);
    do {
      i++; // O "(" do começo ou a vírgula.
      const san = ate(/ /);
      i++;
      const vezes = Number(ate(/[(=,)]/));
      let depois: PosicaoDoLivro | null = null;
      if (texto[i] === '(') depois = posicao();
      else if (texto[i] === '=') {
        i++;
        depois = lidas[Number(ate(/[,)]/))] ?? null;
      }
      esta.jogadas.push({ san, vezes, depois });
    } while (texto[i] === ',');
    i++; // O ")".
    return esta;
  }
  return posicao();
}

/** O que se joga depois destas jogadas, ou null se o livro já não chega aqui. */
export function noLivro(livro: PosicaoDoLivro, sans: readonly string[]): PosicaoDoLivro | null {
  let aqui: PosicaoDoLivro | null = livro;
  for (const san of sans) {
    aqui = aqui?.jogadas.find((j) => j.san === san)?.depois ?? null;
    if (!aqui) return null;
  }
  return aqui;
}

/** Uma jogada à sorte, tantas vezes como a jogam. */
export function escolherDoLivro({ jogadas }: PosicaoDoLivro, aleatorio: Aleatorio): string {
  let sorte = aleatorio() * jogadas.reduce((soma, j) => soma + j.vezes, 0);
  for (const { san, vezes } of jogadas) if ((sorte -= vezes) < 0) return san;
  return jogadas[0]!.san;
}
