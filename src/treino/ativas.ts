import type { Abertura } from '../repertorio/catalogo.ts';

/** O que ligaste ou desligaste à mão. As outras ficam como vêm de origem. */
export type EscolhasDeAberturas = ReadonlyMap<string, boolean>;

/** As que já havia na versão 4. As que a app ganhou depois só entram quando as ligares. */
const LIGADAS_DE_ORIGEM: ReadonlySet<string> = new Set(['Caro-Kann', 'Sistema London', 'Slav Defense']);

export const OUTRAS_RESPOSTAS = '1.e4: outras respostas';
export const OUTRAS_DEPOIS_DE_CF3 = '2.Cf3: outras respostas';
/** Começam em 1.e4 e só servem contra uma das respostas: para as outras é preciso ter o que jogar. */
const DEPOIS_DE_CF3 = ['Italian Game', 'Four Knights Game', 'Scotch Game', 'Ruy Lopez'];
const DEPOIS_DE_E4 = ['Danish Gambit', "King's Gambit", 'Smith-Morra Gambit', 'Vienna Game', ...DEPOIS_DE_CF3];

/** As que importaste vêm ligadas: se as trouxeste, é para as treinares. */
const vemLigada = ({ nome, importada }: Abertura): boolean => importada !== undefined || LIGADAS_DE_ORIGEM.has(nome);

/** As aberturas que entram no treino de hoje e em "tudo misturado". Nunca fica vazio. */
export function aberturasAtivas<A extends Abertura>(aberturas: readonly A[], escolhas: EscolhasDeAberturas): A[] {
  const ligadas = aberturas.filter((a) => escolhas.get(a.nome) ?? vemLigada(a));
  if (ligadas.length > 0) return ligadas;
  // Só acontece se a única ligada era tua e a apagaste.
  return aberturas.filter(vemLigada);
}

/** Ao ligares uma abertura de 1.e4, vale a pena teres também o que jogar contra as outras respostas. */
export function outrasQueFaltam(
  acabadaDeLigar: string,
  aberturas: readonly Abertura[],
  ativas: readonly Abertura[],
): string[] {
  const tem = (lista: readonly Abertura[], nome: string) => lista.some((a) => a.nome === nome);
  return [
    ...(DEPOIS_DE_E4.includes(acabadaDeLigar) ? [OUTRAS_RESPOSTAS] : []),
    ...(DEPOIS_DE_CF3.includes(acabadaDeLigar) ? [OUTRAS_DEPOIS_DE_CF3] : []),
  ].filter((nome) => tem(aberturas, nome) && !tem(ativas, nome));
}
