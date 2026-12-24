import { ARMADILHAS } from '../niveis/corte.ts';
import type { Variante } from '../repertorio/catalogo.ts';
import { COMUM } from './entrada.ts';

export interface Grupo {
  titulo: string;
  /** Em que é que estas variantes são diferentes das outras. */
  nota?: string;
  variantes: Variante[];
}

/** As variantes que mostram erros do adversário, com o que ganhas em cada uma. */
export const ERROS_DO_ADVERSARIO: ReadonlyMap<string, string> = new Map([
  ['Castigar erros', 'O adversário erra e tu ganhas material.'],
  ['Jogadas imprecisas', 'Não ganhas material, mas ficas bem.'],
  [ARMADILHAS, 'O adversário joga o que parece natural, e tu aproveitas.'],
]);

const GRUPOS: readonly Pick<Grupo, 'titulo' | 'nota'>[] = [
  { titulo: 'Principais' },
  { titulo: 'Outras respostas', nota: 'Em Treinar tudo entram aos poucos: primeiro as mais comuns.' },
  { titulo: ARMADILHAS, nota: 'Estão aqui todas, de todos os níveis. No treino de hoje só entram as do teu.' },
  { titulo: 'Raras', nota: 'Aparecem pouco, ou ainda não foram medidas. Em Treinar tudo só entram no fim.' },
  { titulo: 'Castigar erros' },
];

function grupoDe({ nome, linhas }: Variante): string {
  if (nome === ARMADILHAS) return ARMADILHAS;
  if (ERROS_DO_ADVERSARIO.has(nome)) return 'Castigar erros';
  // As primeiras linhas da app não têm frequência: são a base de cada abertura. As que entraram depois têm.
  if (linhas.some((l) => !l.frequencia)) return 'Principais';
  return linhas.some((l) => (l.frequencia?.percentagem ?? 0) >= COMUM) ? 'Outras respostas' : 'Raras';
}

/** Arruma as variantes de uma abertura. Cada uma fica só num grupo, e não há grupos vazios. */
export const agruparVariantes = (variantes: readonly Variante[]): Grupo[] =>
  GRUPOS.map((g) => ({ ...g, variantes: variantes.filter((v) => grupoDe(v) === g.titulo) })).filter(
    (g) => g.variantes.length > 0,
  );
