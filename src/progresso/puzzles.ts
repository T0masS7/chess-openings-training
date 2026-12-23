import { NIVEL_INICIAL, novoNivel } from '../puzzles/nivel.ts';
import { daquiA } from './erros.ts';

/** Um puzzle que falhaste, para o voltares a ver. */
export interface PuzzleFalhado {
  /** O código no Lichess. */
  id: string;
  /** Quantas vezes seguidas já o acertaste desde que o falhaste. */
  seguidos: number;
  /** A partir de quando volta a aparecer, em milissegundos desde 1970. */
  volta: number;
}

export interface DadosDosPuzzles {
  nivel: number;
  /** Quantos já tentaste, a contar com as revisões. */
  feitos: number;
  /** Quantos desses acertaste à primeira e sem pistas. */
  certos: number;
  vistos: Set<string>;
  falhados: PuzzleFalhado[];
}

const DIAS_SE_FALHAS = 3;
const DIAS_SE_ACERTAS = 7;
/** Quantas vezes seguidas tens de acertar, depois de falhares, para ficar aprendido. */
const SEGUIDAS_PARA_APRENDER = 2;

export const semPuzzles = (): DadosDosPuzzles => ({
  nivel: NIVEL_INICIAL,
  feitos: 0,
  certos: 0,
  vistos: new Set(),
  falhados: [],
});

/** O que muda depois de tentares um puzzle. Só a primeira tentativa conta. */
export function responderAoPuzzle(
  antes: DadosDosPuzzles,
  { id, rating }: { id: string; rating: number },
  acertou: boolean,
  agora: number,
): DadosDosPuzzles {
  const falhado = antes.falhados.find((f) => f.id === id);
  const seguidos = acertou && falhado ? falhado.seguidos + 1 : 0;
  const fica = acertou ? falhado && seguidos < SEGUIDAS_PARA_APRENDER : true;
  return {
    // Numa revisão já conheces a solução: não diz nada sobre o teu nível.
    nivel: falhado ? antes.nivel : novoNivel(antes.nivel, rating, acertou, antes.feitos),
    feitos: antes.feitos + 1,
    certos: antes.certos + (acertou ? 1 : 0),
    vistos: new Set(antes.vistos).add(id),
    falhados: [
      ...antes.falhados.filter((f) => f.id !== id),
      ...(fica ? [{ id, seguidos, volta: daquiA(acertou ? DIAS_SE_ACERTAS : DIAS_SE_FALHAS, agora) }] : []),
    ],
  };
}

/** Os que estão na altura de rever, a começar pelos que esperam há mais tempo. */
export const puzzlesPorRever = ({ falhados }: DadosDosPuzzles, agora: number): PuzzleFalhado[] =>
  falhados.filter((f) => f.volta <= agora).sort((a, b) => a.volta - b.volta);

// ---------- Ficheiro ----------

const CODIGO = /^\w{5}$/;
const MAX_PUZZLES = 5000;

/** Os códigos vão num texto só: com milhares de puzzles, ocupa muito menos. */
export const escreverPuzzles = ({ vistos, ...resto }: DadosDosPuzzles) => ({ ...resto, vistos: [...vistos].join(' ') });

/** É um extra: se vier estragado, recomeça do zero sem pôr em risco o resto do progresso. */
export function lerPuzzles(bruto: unknown): DadosDosPuzzles {
  const { nivel, feitos, certos, vistos, falhados } = (bruto ?? {}) as Record<string, unknown>;
  const conta = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 1e6;
  if (!conta(nivel) || nivel < 100 || nivel > 3000 || !conta(feitos) || !conta(certos)) return semPuzzles();
  if (typeof vistos !== 'string' || !Array.isArray(falhados)) return semPuzzles();
  return {
    nivel,
    feitos,
    certos: Math.min(certos, feitos),
    vistos: new Set(vistos.split(' ').filter((id) => CODIGO.test(id)).slice(0, MAX_PUZZLES)),
    falhados: falhados.slice(0, MAX_PUZZLES).flatMap((f: Partial<PuzzleFalhado> | null) => {
      if (typeof f?.id !== 'string' || !CODIGO.test(f.id) || !conta(f.seguidos) || !Number.isFinite(f.volta)) return [];
      return [{ id: f.id, seguidos: f.seguidos, volta: f.volta! }];
    }),
  };
}
