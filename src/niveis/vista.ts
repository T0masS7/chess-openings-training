import type { Progresso } from '../progresso/progresso.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { ARMADILHAS, corteEm, cortar, eExtra } from './corte.ts';
import { NIVEIS, type Nivel } from './niveis.ts';

/** Uma abertura vista de um nível: só as linhas que lá cabem, e só até à jogada que se treina nele. */
export interface AberturaNoNivel extends Abertura {
  /** O nível destas linhas. É mais alto do que o teu quando a abertura só começa mais acima. */
  nivel: Nivel;
  /** Já as treinaste, mas são de um nível acima. O progresso delas fica guardado. */
  emPausa: Linha[];
}

export interface ComoVer {
  nivel: Nivel;
  /** Manter ativas as que já treinaste, mesmo que sejam de um nível acima. */
  manter?: boolean;
  /** O id de uma linha que tem de aparecer, por a teres escolhido à mão. */
  semFalta?: string | undefined;
}

type OQueSabes = Pick<Progresso, 'sabeAte'>;

/** As linhas que importaste não têm nível: servem em todos. */
const nivelDe = (linha: Linha): Nivel => linha.nivel ?? NIVEIS[0];

/** O nível em que a abertura começa a ter linhas. */
export const nivelDeEntrada = ({ linhas }: Pick<Abertura, 'linhas'>): Nivel =>
  NIVEIS.find((n) => linhas.some((l) => nivelDe(l) <= n)) ?? NIVEIS[0];

/** Para escolher: as que só começam mais acima ficam para o fim. */
export const porNivel = (aberturas: readonly AberturaNoNivel[]): AberturaNoNivel[] =>
  aberturas.toSorted((a, b) => a.nivel - b.nivel);

/** As aberturas como se treinam neste nível. */
export const noNivel = (
  aberturas: readonly Abertura[],
  progresso: OQueSabes,
  como: ComoVer,
): AberturaNoNivel[] => aberturas.map((a) => daAbertura(a, progresso, como));

function daAbertura(abertura: Abertura, progresso: OQueSabes, { nivel: teu, manter, semFalta }: ComoVer): AberturaNoNivel {
  // Uma abertura que só começa mais acima mostra as primeiras linhas dela, para não ficar vazia.
  const nivel = Math.max(teu, nivelDeEntrada(abertura)) as Nivel;
  const treinada = (l: Linha) => progresso.sabeAte(l.id) > 0;
  const deCima = abertura.linhas.filter((l) => nivelDe(l) > nivel && treinada(l));
  const entra = (l: Linha) => nivelDe(l) <= nivel || l.id === semFalta || (manter === true && treinada(l));
  const cortadas = abertura.linhas
    .filter(entra)
    // O que já sabes não encolhe, mesmo que desças de nível.
    .map((l) => (l.nivel ? cortar(l, Math.max(corteEm(l, nivelMaior(nivel, l)), progresso.sabeAte(l.id))) : l));
  const linhas = semRepetidas(cortadas, (l) => (l.id === semFalta ? 2 : treinada(l) ? 1 : 0));
  return {
    ...abertura,
    nivel,
    linhas,
    variantes: abertura.variantes
      // As armadilhas veem-se todas, para as poderes treinar quando quiseres. Em `linhas` só estão as do nível.
      .map((v) => ({ ...v, linhas: v.nome === ARMADILHAS ? v.linhas : linhas.filter((l) => l.variante === v.nome) }))
      .filter((v) => v.linhas.length > 0),
    emPausa: manter ? [] : deCima,
  };
}

const nivelMaior = (nivel: Nivel, linha: Linha): Nivel => Math.max(nivel, nivelDe(linha)) as Nivel;

/** Uma linha acima do teu nível não entra no treino de hoje, mesmo que a tenhas ido treinar à mão. */
export function ficaEmPausa(
  linha: Linha,
  daAbertura: readonly Linha[],
  { nivelDasLinhas, manterTreinadas }: Pick<Progresso, 'nivelDasLinhas' | 'manterTreinadas'>,
): boolean {
  if (manterTreinadas || nivelDasLinhas === null) return false;
  return nivelDe(linha) > Math.max(nivelDasLinhas, nivelDeEntrada({ linhas: daAbertura as Linha[] }));
}

/**
 * Cortadas, há linhas que ficam iguais ou que são só o começo de outra. Mostra-se uma: a que tiver
 * mais peso ou, em caso de empate, a primeira. As outras aparecem quando se separarem.
 * As extras não tapam as outras: quem já sabia uma linha não a pode deixar de ver.
 */
function semRepetidas(linhas: readonly Linha[], peso: (l: Linha) => number): Linha[] {
  const jogadas = linhas.map((l) => `${l.jogadas.map((j) => j.uci).join(' ')} `);
  return linhas.filter((linha, i) =>
    linhas.every((outra, j) => {
      if (i === j || !jogadas[j]!.startsWith(jogadas[i]!)) return true;
      if (peso(linha) === 2) return true;
      if (jogadas[i] !== jogadas[j]) return eExtra(outra) && !eExtra(linha);
      return peso(linha) !== peso(outra) ? peso(linha) > peso(outra) : i < j;
    }),
  );
}

/** Até onde já conheces o caminho desta linha, por ela ou por outras que começam igual. */
export function jaConheces(linha: Linha, daAbertura: readonly Linha[], progresso: OQueSabes): number {
  const iguais = (outra: Linha) => {
    const ate = Math.min(progresso.sabeAte(outra.id), linha.jogadas.length);
    let n = 0;
    while (n < ate && outra.jogadas[n]?.uci === linha.jogadas[n]!.uci) n++;
    return n;
  };
  const maior = Math.max(0, ...daAbertura.map(iguais));
  // Tem de sobrar pelo menos uma jogada tua para aprender.
  return linha.jogadas.slice(maior).some((j) => j.cor === linha.cor) ? maior : 0;
}
