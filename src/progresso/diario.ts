import { daquiA } from './erros.ts';

/** O que fizeste em cada dia, para veres o caminho feito. */
export interface DiaDeTreino {
  linhas: number;
  puzzles: number;
  erros: number;
  /** O teu nível nos puzzles, no fim desse dia. */
  nivel?: number;
}

export type Diario = Map<string, DiaDeTreino>;

const MAX_DIAS = 365;
const DIA = /^\d{4}-\d{2}-\d{2}$/;

/** O dia no relógio do aparelho, ex.: "2026-12-23". */
export function nomeDoDia(agora: number | Date = Date.now()): string {
  const data = new Date(agora);
  const doisDigitos = (n: number) => String(n).padStart(2, '0');
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

/** Junta uma coisa feita agora. Os dias mais antigos saem, para o ficheiro não crescer sempre. */
export function anotar(diario: Diario, oQue: 'linhas' | 'puzzles' | 'erros', agora: number, nivel?: number): void {
  const dia = nomeDoDia(agora);
  const antes = diario.get(dia) ?? { linhas: 0, puzzles: 0, erros: 0 };
  diario.set(dia, { ...antes, [oQue]: antes[oQue] + 1, ...(nivel !== undefined && { nivel }) });
  for (const velho of [...diario.keys()].sort().slice(0, -MAX_DIAS)) diario.delete(velho);
}

/** Os últimos `quantos` dias, do mais antigo para hoje. Os dias sem treino vêm a zeros. */
export function ultimosDias(diario: Diario, quantos: number, agora = Date.now()): (DiaDeTreino & { dia: string })[] {
  return Array.from({ length: quantos }, (_, i) => {
    const dia = nomeDoDia(daquiA(i - quantos + 1, agora));
    return { dia, ...(diario.get(dia) ?? { linhas: 0, puzzles: 0, erros: 0 }) };
  });
}

/** O teu nível nos puzzles no dia mais antigo em que se sabe, dentro destes últimos dias. Hoje não conta. */
export function nivelDeAntes(diario: Diario, dias: number, agora = Date.now()): { dia: string; nivel: number } | null {
  const [de, ate] = [nomeDoDia(daquiA(-dias, agora)), nomeDoDia(agora)];
  const sabidos = [...diario].flatMap(([dia, { nivel }]) => (nivel && dia >= de && dia < ate ? [{ dia, nivel }] : []));
  return sabidos.sort((a, b) => a.dia.localeCompare(b.dia))[0] ?? null;
}

// ---------- Ficheiro ----------

/** Cada dia ocupa pouco: [linhas, puzzles, erros] e, se fizeste puzzles, o nível. */
export const escreverDiario = (diario: Diario): Record<string, number[]> =>
  Object.fromEntries(
    [...diario].map(([dia, d]) => [dia, [d.linhas, d.puzzles, d.erros, ...(d.nivel === undefined ? [] : [d.nivel])]]),
  );

/** É um extra: um dia estragado fica de fora. */
export function lerDiario(bruto: unknown): Diario {
  if (typeof bruto !== 'object' || bruto === null) return new Map();
  const conta = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 1e5;
  const dias = Object.entries(bruto).flatMap(([dia, valores]: [string, unknown]): [string, DiaDeTreino][] => {
    if (!DIA.test(dia) || !Array.isArray(valores) || !valores.slice(0, 3).every(conta) || valores.length < 3) return [];
    const [linhas, puzzles, erros, nivel] = valores as [number, number, number, unknown];
    return [[dia, { linhas, puzzles, erros, ...(conta(nivel) && { nivel }) }]];
  });
  return new Map(dias.sort(([a], [b]) => a.localeCompare(b)).slice(-MAX_DIAS));
}
