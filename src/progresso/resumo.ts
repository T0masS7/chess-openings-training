import type { Linha } from '../repertorio/tipos.ts';
import type { Progresso } from './progresso.ts';

/** Como estás num conjunto de linhas. */
export interface Resumo {
  total: number;
  sabidas: number;
  /** Já as treinaste, mas ainda não as sabes. */
  aRever: Linha[];
}

export function resumir(linhas: readonly Linha[], progresso: Pick<Progresso, 'estado'>): Resumo {
  return {
    total: linhas.length,
    sabidas: linhas.filter((l) => progresso.estado(l.id) === 'sabida').length,
    aRever: linhas.filter((l) => progresso.estado(l.id) === 'a-treinar'),
  };
}
