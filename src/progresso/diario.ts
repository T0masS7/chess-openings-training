import { daquiA } from './erros.ts';

/** O que fizeste em cada dia, para veres o caminho feito. */
export interface DiaDeTreino {
  linhas: number;
  puzzles: number;
  erros: number;
  /** O teu nível nos puzzles, no fim desse dia. */
  nivel?: number;
  /** O que falhou nas partidas que jogaste nesse dia. Só desde a 7.0. */
  falhas?: Falhas;
}

/** Quantas partidas se analisaram e quantos erros houve de cada tipo (os de `motivo.ts`, ou "outra"). */
export type Falhas = Readonly<Record<string, number>>;

export type Diario = Map<string, DiaDeTreino>;

const MAX_DIAS = 365;
/** O nome de um tipo de erro. Um de uma versão mais nova também se conserva. */
const TIPO = /^[a-z-]{3,20}$/;
const MAX_TIPOS = 20;
const DIA = /^\d{4}-\d{2}-\d{2}$/;

/** O dia no relógio do aparelho, ex.: "2026-12-23". */
export function nomeDoDia(agora: number | Date = Date.now()): string {
  const data = new Date(agora);
  const doisDigitos = (n: number) => String(n).padStart(2, '0');
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

/** Junta uma coisa feita agora. */
export function anotar(diario: Diario, oQue: 'linhas' | 'puzzles' | 'erros', agora: number, nivel?: number): void {
  const dia = nomeDoDia(agora);
  const antes = diario.get(dia) ?? { linhas: 0, puzzles: 0, erros: 0 };
  diario.set(dia, { ...antes, [oQue]: antes[oQue] + 1, ...(nivel !== undefined && { nivel }) });
  limitar(diario);
}

/**
 * Junta os erros de uma partida acabada de analisar, no dia em que a jogaste. Não conta como treino. `outraVez` é
 * quando voltaste atrás e acabaste a mesma partida de novo: só entram os erros novos.
 */
export function anotarFalhas(diario: Diario, tipos: readonly string[], jogada: number, outraVez = false): void {
  const dia = nomeDoDia(jogada);
  const antes = diario.get(dia) ?? { linhas: 0, puzzles: 0, erros: 0 };
  const falhas: Record<string, number> = { ...antes.falhas };
  for (const tipo of outraVez ? tipos : ['partidas', ...tipos]) falhas[tipo] = (falhas[tipo] ?? 0) + 1;
  diario.set(dia, { ...antes, falhas });
  limitar(diario);
}

/** Os dias mais antigos saem, para o ficheiro não crescer sempre. */
function limitar(diario: Diario): void {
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

type DiaEscrito = (number | null | Falhas)[];

/** Cada dia ocupa pouco: [linhas, puzzles, erros] e, se os houver, o nível dos puzzles e as falhas. */
export const escreverDiario = (diario: Diario): Record<string, DiaEscrito> =>
  Object.fromEntries(
    [...diario].map(([dia, { linhas, puzzles, erros, nivel, falhas }]): [string, DiaEscrito] => {
      const fim = falhas ? [nivel ?? null, falhas] : nivel === undefined ? [] : [nivel];
      return [dia, [linhas, puzzles, erros, ...fim]];
    }),
  );

const conta = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 1e5;

function lerFalhas(bruto: unknown): Pick<DiaDeTreino, 'falhas'> {
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto)) return {};
  const certas = Object.entries(bruto).filter((e): e is [string, number] => TIPO.test(e[0]) && conta(e[1]));
  return certas.length > 0 ? { falhas: Object.fromEntries(certas.slice(0, MAX_TIPOS)) } : {};
}

/** É um extra: um dia estragado fica de fora. */
export function lerDiario(bruto: unknown): Diario {
  if (typeof bruto !== 'object' || bruto === null) return new Map();
  const dias = Object.entries(bruto).flatMap(([dia, valores]: [string, unknown]): [string, DiaDeTreino][] => {
    if (!DIA.test(dia) || !Array.isArray(valores) || !valores.slice(0, 3).every(conta) || valores.length < 3) return [];
    const [linhas, puzzles, erros, nivel, falhas] = valores as [number, number, number, unknown, unknown];
    return [[dia, { linhas, puzzles, erros, ...(conta(nivel) && { nivel }), ...lerFalhas(falhas) }]];
  });
  return new Map(dias.sort(([a], [b]) => a.localeCompare(b)).slice(-MAX_DIAS));
}
