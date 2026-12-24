import { motivoDe, type Motivo } from '../explicar/motivo.ts';
import type { ErroNovo } from '../progresso/erros.ts';
import { Jogo } from '../regras/jogo.ts';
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

/** O que um erro permitiu ao adversário. Null sem um motivo claro, ou se a sequência não estiver guardada. */
export function motivoDoErro(jogo: Jogo, { n, lance }: Pick<JogadaAvaliada, 'n' | 'lance'>, analise: Analise | undefined): Motivo | null {
  const castigo = analise?.sequencias?.[n]?.split(' ');
  if (!castigo) return null;
  const trocada = new Jogo(jogo.vista(n - 1).fen).possiveis.find(({ uci }) => uci === lance.uci)?.captura;
  return motivoDe(jogo.vista(n).fen, castigo, { trocada });
}

/** O tipo de cada erro. "outra" se não houver um motivo claro. */
export const tiposDosErros = (jogo: Jogo, erros: readonly JogadaAvaliada[], analise: Analise): string[] =>
  erros.map((erro) => motivoDoErro(jogo, erro, analise)?.tipo ?? 'outra');
