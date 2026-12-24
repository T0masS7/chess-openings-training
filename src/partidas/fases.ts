/** Abertura, meio-jogo e final: onde começa cada um, só a olhar para as peças que há. */
export const FASES = ['abertura', 'meio-jogo', 'final'] as const;
export type Fase = (typeof FASES)[number];

export const NOMES_DAS_FASES: Readonly<Record<Fase, string>> = { abertura: 'Abertura', 'meio-jogo': 'Meio-jogo', final: 'Final' };

/** Contam-se damas, torres, bispos e cavalos dos dois lados. No início são 14. */
const PECAS_DO_MEIO = 10;
const PECAS_DO_FINAL = 6;
/** Com menos do que isto na primeira fila, as peças de um lado já saíram. */
const POR_SAIR = 4;

function faseSozinha(chave: string): Fase {
  const filas = chave.split(' ')[0]!.split('/');
  const pecas = (texto: string, quais: RegExp) => texto.match(quais)?.length ?? 0;
  const quantas = pecas(filas.join(''), /[qrbn]/gi);
  if (quantas <= PECAS_DO_FINAL) return 'final';
  const sairam = pecas(filas[0]!, /[qrbnk]/g) < POR_SAIR || pecas(filas[7]!, /[QRBNK]/g) < POR_SAIR;
  return quantas <= PECAS_DO_MEIO || sairam ? 'meio-jogo' : 'abertura';
}

/** A fase de cada posição. Nunca se volta atrás: uma promoção não faz de um final um meio-jogo. */
export function fasesDe(chaves: readonly string[]): Fase[] {
  let vai = 0;
  return chaves.map((chave) => FASES[(vai = Math.max(vai, FASES.indexOf(faseSozinha(chave))))]!);
}
