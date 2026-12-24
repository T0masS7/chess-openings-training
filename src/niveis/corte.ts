import { ultimoNome } from '../repertorio/nomes.ts';
import { posicoes, type JogadaDaLinha, type Linha } from '../repertorio/tipos.ts';
import { JOGADAS_TUAS, type Nivel } from './niveis.ts';

const captura = (j: JogadaDaLinha | undefined): string | null => (j?.san.includes('x') ? j.uci.slice(2, 4) : null);

/** O grupo das armadilhas de cada abertura. */
export const ARMADILHAS = 'Armadilhas';
/** O que estas linhas ensinam está no fim, quando ganhas o material: nunca se cortam. */
export const NUNCA_SE_CORTAM: ReadonlySet<string> = new Set(['Castigar erros', ARMADILHAS]);

/** As da versão 7.1, que entram inteiras: somam-se às outras e não podem tapar nenhuma. */
export const eExtra = ({ variante, semCorte }: Pick<Linha, 'variante' | 'semCorte'>): boolean =>
  semCorte === true || variante === ARMADILHAS;

/** Quantas jogadas da linha (as tuas e as dele) se treinam neste nível. */
export function corteEm({ jogadas, cor, variante, semCorte }: Pick<Linha, 'jogadas' | 'cor' | 'variante' | 'semCorte'>, nivel: Nivel): number {
  if (semCorte || NUNCA_SE_CORTAM.has(variante)) return jogadas.length;
  let minhas = 0;
  const ultima = jogadas.findIndex((j) => j.cor === cor && ++minhas === JOGADAS_TUAS[nivel]);
  if (ultima < 0) return jogadas.length;
  let n = ultima + 1;
  while (aMeioDeUmaTroca(jogadas, n)) n += 2;
  return Math.min(n, jogadas.length);
}

/** Ele toma já a seguir na casa onde acabaste de tomar, ou toma e tu retomas na mesma casa. */
function aMeioDeUmaTroca(jogadas: readonly JogadaDaLinha[], n: number): boolean {
  const casa = captura(jogadas[n]);
  return casa !== null && (casa === captura(jogadas[n - 1]) || casa === captura(jogadas[n + 1]));
}

/** A linha só até à jogada `n`. Continua a ser a mesma: o id não muda. */
export function cortar(linha: Linha, n: number): Linha {
  const { jogadas, plano: _, emTroca: __, queda: ___, seNaoCair: ____, oficial, ...resto } = linha;
  if (n >= jogadas.length) return linha;
  const cortada = { ...resto, jogadas: jogadas.slice(0, n), final: jogadas[n]!.chave, continua: true };
  // O nome tem de ser o da posição onde a linha agora acaba.
  return { ...cortada, ...(oficial && { oficial: ultimoNome(posicoes(cortada)) ?? oficial }) };
}
