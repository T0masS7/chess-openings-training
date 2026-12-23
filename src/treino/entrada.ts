import type { Progresso } from '../progresso/progresso.ts';
import type { Linha } from '../repertorio/tipos.ts';

/** A partir daqui, em cada 100 partidas, uma resposta é comum. Abaixo é rara. */
export const COMUM = 9;
/** Quantas linhas por estrear entram de cada vez. */
const DE_CADA_VEZ = 4;

/**
 * As linhas a treinar quando escolhes uma abertura inteira. As que têm frequência entram aos
 * poucos, da mais comum para a mais rara, e as raras só depois de estreares todas as comuns.
 * As outras (as primeiras da app e as que importaste) entram sempre.
 */
export function emTreino(linhas: readonly Linha[], progresso: Pick<Progresso, 'estado'>): Linha[] {
  const peso = (l: Linha) => l.frequencia?.percentagem ?? 0;
  const porEstrear = linhas.filter((l) => l.frequencia && progresso.estado(l.id) === 'nova');
  const comuns = porEstrear.filter((l) => peso(l) >= COMUM);
  const proximas = (comuns.length > 0 ? comuns : porEstrear)
    .slice()
    .sort((a, b) => peso(b) - peso(a))
    .slice(0, DE_CADA_VEZ);
  return linhas.filter((l) => !porEstrear.includes(l) || proximas.includes(l));
}
