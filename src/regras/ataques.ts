import type { Peca } from './jogo.ts';
import { pecasDe, type NoTabuleiro } from './perigo.ts';

/** As peças de uma posição, por casa. */
export type Tabuleiro = ReadonlyMap<string, NoTabuleiro>;

export const tabuleiroDe = (fen: string): Tabuleiro => new Map(pecasDe(fen).map((p) => [p.casa, p]));

type Direcao = readonly [x: number, y: number];
const RETAS: readonly Direcao[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAGONAIS: readonly Direcao[] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const DO_CAVALO: readonly Direcao[] = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

/** As peças que andam até bater em alguma coisa, e por onde. */
const DE_LONGE: Partial<Record<Peca, readonly Direcao[]>> = { b: DIAGONAIS, r: RETAS, q: [...RETAS, ...DIAGONAIS] };

function andar(casa: string, [x, y]: Direcao): string | null {
  const [coluna, fila] = [casa.charCodeAt(0) + x, Number(casa[1]) + y];
  return coluna < 97 || coluna > 104 || fila < 1 || fila > 8 ? null : `${String.fromCharCode(coluna)}${fila}`;
}

/** As peças que há a partir de uma casa, nesta direção, da mais perto para a mais longe. */
function naDirecao(tabuleiro: Tabuleiro, casa: string, direcao: Direcao): NoTabuleiro[] {
  const achadas: NoTabuleiro[] = [];
  for (let c = andar(casa, direcao); c; c = andar(c, direcao)) {
    const peca = tabuleiro.get(c);
    if (peca) achadas.push(peca);
  }
  return achadas;
}

/** As peças do adversário que esta ataca, mesmo que não as possa comer por estar cravada. */
export function atacadasPor(tabuleiro: Tabuleiro, { casa, peca, cor }: NoTabuleiro): NoTabuleiro[] {
  const longe = DE_LONGE[peca];
  const paraCima = cor === 'brancas' ? 1 : -1;
  const passos = peca === 'n' ? DO_CAVALO : peca === 'k' ? [...RETAS, ...DIAGONAIS] : [[1, paraCima], [-1, paraCima]] as const;
  const tocadas = longe
    ? longe.map((d) => naDirecao(tabuleiro, casa, d)[0])
    : passos.map((d) => tabuleiro.get(andar(casa, d) ?? ''));
  return tocadas.filter((p): p is NoTabuleiro => p !== undefined && p.cor !== cor);
}

/** As peças do adversário que esta prende à frente de outra: `presa` não pode sair sem `atras` ficar atacada. */
export function cravadasPor(tabuleiro: Tabuleiro, { casa, peca, cor }: NoTabuleiro): { presa: NoTabuleiro; atras: NoTabuleiro }[] {
  return (DE_LONGE[peca] ?? []).flatMap((d) => {
    const [presa, atras] = naDirecao(tabuleiro, casa, d);
    return presa && atras && presa.cor !== cor && atras.cor !== cor ? [{ presa, atras }] : [];
  });
}
