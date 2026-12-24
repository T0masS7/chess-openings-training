import type { Progresso } from '../progresso/progresso.ts';
import { estadoDaLinha } from '../progresso/resumo.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import { nivelSeguinte, type Nivel } from './niveis.ts';

/** Que parte das linhas do nível tens de saber para a app sugerir subir. */
const PARTE_SABIDA = 0.8;
/** Os puzzles do Lichess dão números mais altos do que os das partidas. */
const FOLGA_DOS_PUZZLES = 200;

/** O nível a seguir, se já sabes quase tudo do teu. Só sugere: quem escolhe és tu. */
export function podesSubir(
  ativas: readonly Abertura[],
  progresso: Pick<Progresso, 'estado' | 'sabeAte' | 'puzzles'>,
  nivel: Nivel,
): Nivel | null {
  const linhas = ativas.flatMap((a) => a.linhas);
  const sabidas = linhas.filter((l) => estadoDaLinha(l, progresso) === 'sabida').length;
  const chega = sabidas >= linhas.length * PARTE_SABIDA && progresso.puzzles.nivel >= nivel + FOLGA_DOS_PUZZLES;
  return (chega && nivelSeguinte(nivel)) || null;
}
