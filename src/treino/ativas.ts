import type { Abertura } from '../repertorio/catalogo.ts';

/** O que ligaste ou desligaste à mão. As outras ficam como vêm de origem. */
export type EscolhasDeAberturas = ReadonlyMap<string, boolean>;

/** As que já havia na versão 4. As que a app ganhou depois só entram quando as ligares. */
const LIGADAS_DE_ORIGEM: ReadonlySet<string> = new Set(['Caro-Kann', 'Sistema London', 'Slav Defense']);

export const OUTRAS_RESPOSTAS = '1.e4: outras respostas';
/** Só servem para uma resposta a 1.e4: para as outras respostas é preciso ter o que jogar. */
const GAMBITOS_DE_E4: ReadonlySet<string> = new Set(['Danish Gambit', "King's Gambit", 'Smith-Morra Gambit']);

/** As que importaste vêm ligadas: se as trouxeste, é para as treinares. */
const vemLigada = ({ nome, importada }: Abertura): boolean => importada !== undefined || LIGADAS_DE_ORIGEM.has(nome);

/** As aberturas que entram no treino de hoje e em "tudo misturado". Nunca fica vazio. */
export function aberturasAtivas<A extends Abertura>(aberturas: readonly A[], escolhas: EscolhasDeAberturas): A[] {
  const ligadas = aberturas.filter((a) => escolhas.get(a.nome) ?? vemLigada(a));
  if (ligadas.length > 0) return ligadas;
  // Só acontece se a única ligada era tua e a apagaste.
  return aberturas.filter(vemLigada);
}

/** Ao ligares um gambito de 1.e4, vale a pena teres também o que jogar contra as outras respostas. */
export function faltamOutrasRespostas(
  acabadaDeLigar: string,
  aberturas: readonly Abertura[],
  ativas: readonly Abertura[],
): boolean {
  const tem = (lista: readonly Abertura[]) => lista.some((a) => a.nome === OUTRAS_RESPOSTAS);
  return GAMBITOS_DE_E4.has(acabadaDeLigar) && tem(aberturas) && !tem(ativas);
}
