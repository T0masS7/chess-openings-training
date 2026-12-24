import type { Motor } from '../motor/motor.ts';
import { Jogo, type Cor } from '../regras/jogo.ts';
import { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { jogadasAvaliadas, type JogadaAvaliada } from '../vantagem/efeito.ts';
import { doLado, probabilidade } from '../vantagem/vantagem.ts';
import { vantagens } from '../vantagem/vantagens.ts';
import { lancesDe, type Analise, type PartidaGuardada } from './partida-guardada.ts';

/** Primeiro uma vista de olhos a todas as posições; depois, com mais tempo, só as que parecem erros. */
const DEPRESSA = { profundidade: 12, tempoMs: 300 };
const COM_CALMA = { profundidade: 16, tempoMs: 1200 };

/** Quanto da barra de avanço enche a primeira vista de olhos. */
const PRIMEIRA_PARTE = 0.6;
/** Quantos erros de cada partida vão para "Os meus erros": com mais, a lista nunca mais acabava. */
const OS_PIORES = 3;

type DoRepertorio = (chave: string, uci: string) => boolean;

export function jogoDe(partida: Pick<PartidaGuardada, 'lances'>): Jogo {
  const jogo = new Jogo();
  for (const uci of lancesDe(partida)) if (!jogo.jogarUci(uci)) break;
  return jogo;
}

/** Os erros a sério do teu lado, pela ordem da partida. As imprecisões ficam de fora. */
export const errosDe = (jogo: Jogo, cor: Cor, avaliacoes: Avaliacoes, doRepertorio: DoRepertorio): JogadaAvaliada[] =>
  jogadasAvaliadas(jogo, cor, vantagens(jogo, avaliacoes), doRepertorio).filter(
    ({ efeito }) => efeito === 'erro' || efeito === 'erro-grave',
  );

/** Os erros graves que mais custaram, para voltares a eles noutro dia. */
export const osPiores = (erros: readonly JogadaAvaliada[]): JogadaAvaliada[] => {
  const custo = ({ antes, depois }: JogadaAvaliada) => probabilidade(antes) - probabilidade(depois);
  return erros
    .filter(({ efeito }) => efeito === 'erro-grave')
    .sort((a, b) => custo(b) - custo(a))
    .slice(0, OS_PIORES);
};

export interface PedidoDeAnalise {
  motor: () => Motor;
  jogo: Jogo;
  cor: Cor;
  doRepertorio: DoRepertorio;
  /** Vai sendo preenchido, para o ecrã mostrar o que já se sabe. */
  avaliacoes: Avaliacoes;
  /** De 0 a 1. */
  aoAvancar?(feito: number): void;
  sinal?: AbortSignal;
}

export async function analisarPartida(pedido: PedidoDeAnalise): Promise<Analise> {
  const { motor, jogo, cor, doRepertorio, avaliacoes, aoAvancar, sinal } = pedido;
  const { chaves } = jogo;
  const { fen, lances } = jogo.percurso;

  async function avaliar(n: number, limites: typeof DEPRESSA): Promise<void> {
    const [melhor] = await motor().analisar({ fen, lances: lances.slice(0, n), ...limites }, sinal);
    if (!melhor?.uci) throw new Error('O motor não deu uma avaliação.');
    const deQuem = n % 2 === 0 ? 'brancas' : 'pretas';
    avaliacoes.guardar(chaves[n]!, { pontos: doLado(melhor.pontos, deQuem), melhor: melhor.uci });
  }

  // A última posição de uma partida acabada em mate não tem jogadas para avaliar.
  const total = jogo.fim ? chaves.length - 1 : chaves.length;
  for (let n = 0; n < total; n++) {
    await avaliar(n, DEPRESSA);
    aoAvancar?.((PRIMEIRA_PARTE * (n + 1)) / total);
  }
  const suspeitas = [...new Set(errosDe(jogo, cor, avaliacoes, doRepertorio).flatMap(({ n }) => [n - 1, n]))];
  for (const [i, n] of suspeitas.entries()) {
    if (n < total) await avaliar(n, COM_CALMA);
    aoAvancar?.(PRIMEIRA_PARTE + ((1 - PRIMEIRA_PARTE) * (i + 1)) / suspeitas.length);
  }

  const todas = vantagens(jogo, avaliacoes);
  return {
    pontos: todas.map((v) => v?.pontos ?? 0),
    melhores: todas.map((v) => v?.melhor ?? '-').join(' '),
  };
}

/** As contas de uma partida que já tinhas visto. */
export function reporAnalise(jogo: Jogo, { pontos, melhores }: Analise): Avaliacoes {
  const avaliacoes = new Avaliacoes();
  const jogadas = melhores.split(' ');
  jogo.chaves.forEach((chave, n) => {
    const melhor = jogadas[n];
    if (pontos[n] !== undefined) avaliacoes.guardar(chave, { pontos: pontos[n], ...(melhor && melhor !== '-' && { melhor }) });
  });
  return avaliacoes;
}
