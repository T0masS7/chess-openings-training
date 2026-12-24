import { ultimoNome } from '../repertorio/nomes.ts';
import { posicoes, type JogadaDaLinha, type Linha } from '../repertorio/tipos.ts';
import { JOGADAS_TUAS, type Nivel } from './niveis.ts';

const captura = (j: JogadaDaLinha | undefined): string | null => (j?.san.includes('x') ? j.uci.slice(2, 4) : null);

/** Quantas jogadas da linha (as tuas e as dele) se treinam neste nível. */
export function corteEm({ jogadas, cor }: Pick<Linha, 'jogadas' | 'cor'>, nivel: Nivel): number {
  let minhas = 0;
  const ultima = jogadas.findIndex((j) => j.cor === cor && ++minhas === JOGADAS_TUAS[nivel]);
  if (ultima < 0) return jogadas.length;
  const n = ultima + 1;
  // Não se pára a meio de uma troca: se ele toma e tu retomas na mesma casa, a tua jogada ainda entra.
  const dele = captura(jogadas[n]);
  return dele !== null && dele === captura(jogadas[n + 1]) ? n + 2 : n;
}

/** A linha só até à jogada `n`. Continua a ser a mesma: o id não muda. */
export function cortar(linha: Linha, n: number): Linha {
  const { jogadas, plano: _, emTroca: __, oficial, ...resto } = linha;
  if (n >= jogadas.length) return linha;
  const cortada = { ...resto, jogadas: jogadas.slice(0, n), final: jogadas[n]!.chave, continua: true };
  // O nome tem de ser o da posição onde a linha agora acaba.
  return { ...cortada, ...(oficial && { oficial: ultimoNome(posicoes(cortada)) ?? oficial }) };
}
