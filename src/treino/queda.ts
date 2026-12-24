import type { Linha, Queda } from '../repertorio/tipos.ts';
import { jogadaComNumero } from '../regras/notacao.ts';

/** Com menos partidas do que estas, a percentagem ainda não quer dizer nada. */
export const PARTIDAS_PARA_MEDIR = 25;

/** "Em cada 100 que chegam aqui, 69 caem", sempre da mesma forma. */
export function quantosCaem({ percentagem, partidas, naFonte }: Queda): string {
  if (partidas !== undefined && partidas < PARTIDAS_PARA_MEDIR) return 'É raro chegar aqui: ainda não dá para medir quantos caem.';
  const quantos = percentagem === 0 ? 'nenhum cai' : percentagem === 1 ? '1 cai' : `${percentagem} caem`;
  return `Em cada 100 que chegam aqui, ${quantos}${naFonte ? ` (${naFonte}, segundo a fonte)` : ''}.`;
}

/** A jogada em que ele cai: "4...Dxb2". */
export const jogadaDaQueda = ({ jogadas, queda }: Pick<Linha, 'jogadas' | 'queda'>): string =>
  queda ? jogadaComNumero(queda.n + 1, jogadas[queda.n]!.san) : '';

