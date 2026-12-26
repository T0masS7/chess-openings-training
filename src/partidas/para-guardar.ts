import { motivoDe, type Motivo } from '../explicar/motivo.ts';
import type { ErroNovo } from '../progresso/erros.ts';
import { Jogo } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import type { JogadaAvaliada } from '../vantagem/efeito.ts';
import { osPiores } from './analisar.ts';
import type { Analise } from './partida-guardada.ts';
import { custo, jogadasDoResumo, type PedidoDeResumo } from './resumo.ts';

/** Quantas oportunidades perdidas de cada partida vão para "Os meus erros", além dos piores erros. */
const AS_PIORES = 2;

export interface ParaRever {
  /** Os erros graves que mais custaram. */
  piores: ErroNovo[];
  /** Ele errou e tu não aproveitaste. Só as que ainda não estão nos piores. */
  oportunidades: ErroNovo[];
}

/** O que vai de uma partida para "Os meus erros". `erros` são os que `errosDe` encontra. */
export function paraRever(pedido: PedidoDeResumo, erros: readonly JogadaAvaliada[]): ParaRever {
  const perdidas = jogadasDoResumo(pedido)
    .filter(({ classe }) => classe === 'oportunidade')
    .sort((a, b) => custo(b) - custo(a));
  const piores = osPiores(erros);
  const guardar = ({ n, lance }: Pick<JogadaAvaliada, 'n' | 'lance'>): ErroNovo => ({
    fen: pedido.jogo.vista(n - 1).fen,
    jogada: lance.uci,
    ...(perdidas.some((p) => p.n === n) && { oportunidade: true }),
  });
  return {
    piores: piores.map(guardar),
    oportunidades: perdidas.filter(({ n }) => !piores.some((p) => p.n === n)).slice(0, AS_PIORES).map(guardar),
  };
}

/**
 * O que uma jogada tua permitiu ou, se não permitiu nada, o que deixou fugir. Null sem um motivo claro, ou se as
 * sequências não estiverem guardadas.
 */
export const motivoDoErro = (jogo: Jogo, erro: Pick<JogadaAvaliada, 'n' | 'lance'>, analise: Analise | undefined): Motivo | null =>
  motivoDoCastigo(jogo, erro, analise) ?? daMelhor(jogo, erro, analise);

function daMelhor(jogo: Jogo, { n }: Pick<JogadaAvaliada, 'n'>, analise: Analise | undefined): Motivo | null {
  const melhor = analise?.sequencias?.[n - 1]?.split(' ');
  if (!melhor) return null;
  const { fen } = jogo.vista(n - 1);
  const motivo = motivoDe(fen, melhor, { tua: true, trocada: jogo.historico[n - 2]?.captura });
  const san = new Jogo(fen).jogarUci(melhor[0]!)?.san;
  return motivo && san ? { ...motivo, frase: `Melhor era ${notacaoPortuguesa(san)}. ${motivo.frase}` } : null;
}

/** Só o que a jogada permitiu, sem dizer o que era melhor. */
export function motivoDoCastigo(jogo: Jogo, { n, lance }: Pick<JogadaAvaliada, 'n' | 'lance'>, analise: Analise | undefined): Motivo | null {
  const castigo = analise?.sequencias?.[n]?.split(' ');
  if (!castigo) return null;
  return motivoDe(jogo.vista(n).fen, castigo, { trocada: lance.captura });
}

/** O tipo de cada erro. "outra" se não houver um motivo claro. */
export const tiposDosErros = (jogo: Jogo, erros: readonly JogadaAvaliada[], analise: Analise): string[] =>
  erros.map((erro) => motivoDoErro(jogo, erro, analise)?.tipo ?? 'outra');
