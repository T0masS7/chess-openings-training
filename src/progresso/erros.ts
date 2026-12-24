import { chaveDaPosicao } from '../regras/jogo.ts';

/** Um erro que fizeste numa partida, contra o bot ou importada. Guarda-se a posição, para voltares a ela. */
export interface ErroGuardado {
  /** Como estava o tabuleiro antes de errares. */
  fen: string;
  /** O que jogaste, em UCI. */
  jogada: string;
  /** Quantas vezes seguidas já encontraste uma jogada boa. */
  seguidos: number;
  /** A partir de quando volta a aparecer, em milissegundos desde 1970. */
  volta: number;
  /** Ele tinha acabado de errar, e tu não aproveitaste. */
  oportunidade?: true;
}

/** O que se sabe de um erro acabado de encontrar. */
export type ErroNovo = Pick<ErroGuardado, 'fen' | 'jogada' | 'oportunidade'>;

/** Quantas vezes seguidas tens de acertar para o erro ficar aprendido. */
const SEGUIDAS_PARA_APRENDER = 2;
const DIAS_SE_ACERTAS = 3;
const DIAS_SE_FALHAS = 1;
/** Chega para muitas partidas e continua a caber no aparelho. */
export const MAX_ERROS = 200;

export const aprendido = ({ seguidos }: ErroGuardado): boolean => seguidos >= SEGUIDAS_PARA_APRENDER;

/** O começo do dia, daqui a `dias` dias: um erro que volta amanhã aparece logo de manhã. */
export function daquiA(dias: number, agora: number): number {
  const data = new Date(agora);
  data.setHours(0, 0, 0, 0);
  data.setDate(data.getDate() + dias);
  return data.getTime();
}

const mesmaPosicao = (a: string, b: string): boolean => chaveDaPosicao(a) === chaveDaPosicao(b);

/** Junta um erro acabado de fazer. Se já lá estava essa posição, volta ao princípio. */
export function juntarErro(
  erros: readonly ErroGuardado[],
  novo: ErroNovo,
  agora: number,
): ErroGuardado[] {
  const outros = erros.filter((e) => !mesmaPosicao(e.fen, novo.fen));
  // Cheio: sai o que já aprendeste há mais tempo e, só depois, o erro mais antigo.
  while (outros.length >= MAX_ERROS) outros.splice(Math.max(0, outros.findIndex(aprendido)), 1);
  return [...outros, { ...novo, seguidos: 0, volta: agora }];
}

/** Já acertaste nesta posição depois desse dia? Então a partida é antiga, e o que aprendeste conta. */
const jaPassou = ({ seguidos, volta }: ErroGuardado, jogados: number): boolean =>
  seguidos > 0 && jogados < daquiA(1 - DIAS_SE_ACERTAS, volta);

/**
 * Junta os erros de uma partida tua, jogada no dia `jogados`. Se já não couberem, ficam de fora: nunca
 * tiram o lugar a um por aprender. Rever outra vez uma partida antiga não faz esquecer o que já sabes.
 */
export function juntarSemPerder(
  erros: readonly ErroGuardado[],
  novos: readonly ErroNovo[],
  jogados: number,
  agora: number,
): ErroGuardado[] {
  return novos.reduce<ErroGuardado[]>((todos, novo) => {
    if (todos.some((e) => mesmaPosicao(e.fen, novo.fen) && jaPassou(e, jogados))) return todos;
    const cabe = todos.length < MAX_ERROS || todos.some((e) => aprendido(e) || mesmaPosicao(e.fen, novo.fen));
    return cabe ? juntarErro(todos, novo, agora) : todos;
  }, [...erros]);
}

/** O que muda num erro depois de voltares à posição. */
export function responderAoErro(erro: ErroGuardado, acertou: boolean, agora: number): ErroGuardado {
  return acertou
    ? { ...erro, seguidos: erro.seguidos + 1, volta: daquiA(DIAS_SE_ACERTAS, agora) }
    : { ...erro, seguidos: 0, volta: daquiA(DIAS_SE_FALHAS, agora) };
}

/** Os erros que estão na altura de rever, a começar pelos que esperam há mais tempo. */
export const errosPorRever = (erros: readonly ErroGuardado[], agora: number): ErroGuardado[] =>
  erros.filter((e) => !aprendido(e) && e.volta <= agora).sort((a, b) => a.volta - b.volta);
