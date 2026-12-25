/**
 * Os teus melhores resultados nos jogos rápidos, quantas vezes já conseguiste cada final ou posição ganha, e quantas
 * vezes jogaste contra cada abertura (ver praticar/contra-registo.ts).
 */
export type Recorde = 'perigo' | 'coordenadas-brancas' | 'coordenadas-pretas' | 'sequencia' | 'seguras' | 'comer' | `final-${string}` | `ganho-${string}` | `contra-${string}`;
export type Recordes = Map<string, number>;

const NOME = /^[a-z0-9-]{1,40}$/;
/** Cada posição ganha tem o seu. Se não couberem todos, ficam primeiro os dos jogos e dos finais. */
const MAX_RECORDES = 500;

/** É um extra: o que estiver estragado fica de fora. */
export function lerRecordes(bruto: unknown): Recordes {
  if (typeof bruto !== 'object' || bruto === null) return new Map();
  const certos = Object.entries(bruto).filter(
    (r): r is [string, number] => NOME.test(r[0]) && Number.isInteger(r[1]) && r[1] > 0 && r[1] < 1e5,
  );
  const deUmaPosicao = ([nome]: [string, number]) => nome.startsWith('ganho-');
  return new Map([...certos.filter((r) => !deUmaPosicao(r)), ...certos.filter(deUmaPosicao)].slice(0, MAX_RECORDES));
}

/** De cada um, fica o melhor dos dois. */
export function juntarRecordes(a: Recordes, b: Recordes): Recordes {
  const juntos = new Map(a);
  for (const [nome, valor] of b) juntos.set(nome, Math.max(valor, a.get(nome) ?? 0));
  return juntos;
}
