import type { Armazem, Passagem } from './progresso.ts';

/**
 * Linhas que já acabaste, mas em que o motor ainda está a ver uma jogada fora da linha. Guardam-se logo, à parte: se
 * fechares a app nesse momento, contam-se da próxima vez que a abrires, com a data certa.
 */
export interface PassagemAMeio {
  /** A linha. */
  id: string;
  /** Com o que se sabia: uma jogada por ver conta como "fora da linha", como quando não há motor. */
  passagem: Passagem;
  /** Quando a acabaste, em milissegundos desde 1970. */
  quando: number;
}

const CHAVE = 'treino-de-aberturas.a-meio';
/** Só há mais do que uma com vários separadores abertos. */
const MAX = 20;

const eNumero = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;

function lerUma(bruta: unknown): PassagemAMeio[] {
  const { id, quando, passagem } = (bruta ?? {}) as Partial<PassagemAMeio>;
  const { erros, comAjuda, completa, ate } = (passagem ?? {}) as Partial<Passagem>;
  if (typeof id !== 'string' || !eNumero(quando) || !eNumero(erros) || typeof completa !== 'boolean') return [];
  return [{ id, quando, passagem: { erros, comAjuda: comAjuda === true, foraDaLinha: true, completa, ...(eNumero(ate) && { ate }) } }];
}

function ler(armazem: Armazem): PassagemAMeio[] {
  try {
    const todas: unknown = JSON.parse(armazem.ler(CHAVE) || '[]');
    return Array.isArray(todas) ? todas.flatMap(lerUma) : [];
  } catch {
    return []; // Estragado: não vale mais do que o progresso, que está noutro sítio.
  }
}

function gravar(armazem: Armazem, todas: readonly PassagemAMeio[]): boolean {
  try {
    armazem.gravar(CHAVE, todas.length > 0 ? JSON.stringify(todas) : '');
    return true;
  } catch {
    return false; // Sem espaço: fica como antes da 7.5, à espera do motor.
  }
}

/** Devolve falso se não deu para guardar. */
export const juntarAMeio = (armazem: Armazem, nova: PassagemAMeio): boolean =>
  gravar(armazem, [...ler(armazem), nova].slice(-MAX));

/** Tira uma e diz se ainda lá estava. Quem a tira é quem a conta: assim, nunca conta duas vezes. */
export function tirarAMeio(armazem: Armazem, { id, quando }: Pick<PassagemAMeio, 'id' | 'quando'>): boolean {
  const todas = ler(armazem);
  const outras = todas.filter((p) => p.id !== id || p.quando !== quando);
  return outras.length < todas.length && gravar(armazem, outras);
}

/** As que ficaram de uma vez em que a app fechou antes de o motor acabar. */
export function tirarTodasAMeio(armazem: Armazem): PassagemAMeio[] {
  const todas = ler(armazem);
  return todas.length > 0 && gravar(armazem, []) ? todas : [];
}
