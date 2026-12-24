import type { Progresso } from '../progresso/progresso.ts';
import { estadoDaLinha } from '../progresso/resumo.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import { nivelSeguinte, type Nivel } from './niveis.ts';

/** Que parte das linhas do nível tens de saber para a app sugerir subir. */
const PARTE_SABIDA = 0.8;
/** Os puzzles do Lichess dão números mais altos do que os das partidas. */
const FOLGA_DOS_PUZZLES = 200;

export interface ParaSubir {
  para: Nivel;
  linhas: { sabes: number; precisas: number };
  puzzles: { nivel: number; precisas: number };
}

/** O que a app espera antes de sugerir o nível seguinte. Null se já estás no último. */
export function paraSubir(
  ativas: readonly Abertura[],
  progresso: Pick<Progresso, 'estado' | 'sabeAte' | 'puzzles'>,
  nivel: Nivel,
): ParaSubir | null {
  const para = nivelSeguinte(nivel);
  const linhas = ativas.flatMap((a) => a.linhas);
  if (!para || linhas.length === 0) return null;
  const sabes = linhas.filter((l) => estadoDaLinha(l, progresso) === 'sabida').length;
  return {
    para,
    linhas: { sabes, precisas: Math.ceil(linhas.length * PARTE_SABIDA) },
    puzzles: { nivel: progresso.puzzles.nivel, precisas: nivel + FOLGA_DOS_PUZZLES },
  };
}

/** O nível a seguir, se já sabes quase tudo do teu. Só sugere: quem escolhe és tu. */
export function podesSubir(...pedido: Parameters<typeof paraSubir>): Nivel | null {
  const falta = paraSubir(...pedido);
  if (!falta) return null;
  const { para, linhas, puzzles } = falta;
  return linhas.sabes >= linhas.precisas && puzzles.nivel >= puzzles.precisas ? para : null;
}
