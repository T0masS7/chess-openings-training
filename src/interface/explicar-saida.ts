import { NIVEL_DE_ORIGEM } from '../niveis/niveis.ts';
import { ondeHaResposta, saidaDoRepertorio, type Saida } from '../partidas/saida.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { Cor, Jogo } from '../regras/jogo.ts';
import { jogadaComNumero } from '../regras/notacao.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import { el } from './dom.ts';

export interface PedidoDaSaida {
  jogo: Jogo;
  cor: Cor;
  /** As aberturas ligadas, no teu nível: é com elas que se vê onde saíste. */
  ligadas: ReadonlyMap<string, Repertorio>;
  /** Todas, por inteiro. */
  todas: ReadonlyMap<string, Repertorio>;
  progresso: Progresso;
  /** A resposta desta posição ainda não se pode dizer? Se foi um erro teu por resolver, primeiro tentas tu. */
  escondida?: ((chave: string) => boolean) | undefined;
}

export interface SaidaExplicada {
  saida: Saida | null;
  texto: string;
  nota: string;
  tom: 'normal' | 'certo' | 'desvio';
}

/** Com menos jogadas iguais, ainda não se pode dizer que abertura era. */
const JOGADAS_PARA_RECONHECER = 3;

/** O número da tua última jogada que seguiu o repertório. `n` conta as jogadas dos dois. */
export const ultimaDoRepertorio = ({ n }: Pick<Saida, 'n'>, cor: Cor): number => (cor === 'brancas' ? Math.ceil(n / 2) : Math.floor(n / 2));

/** Até onde a partida seguiu o teu repertório, e quem saiu dele. */
export function explicarSaida(pedido: PedidoDaSaida): SaidaExplicada {
  const { jogo, cor, ligadas, todas, escondida } = pedido;
  const saida = saidaDoRepertorio(jogo, cor, ligadas);
  if (!saida) {
    const outra = saidaDoRepertorio(jogo, cor, todas);
    const parecida = outra && outra.n >= JOGADAS_PARA_RECONHECER;
    return {
      saida,
      texto: 'Nenhuma das tuas aberturas apareceu nesta partida.',
      nota: parecida ? `Foi parecida com "${outra.abertura}". Está em Aberturas, se a quiseres ligar.` : '',
      tom: 'normal',
    };
  }
  const { quem, lance, n, esperadas, abertura } = saida;
  const jogada = lance && jogadaComNumero(n + 1, lance.san);
  if (quem === 'tu') {
    const certas = [...new Set(esperadas.map(({ san }) => jogadaComNumero(n + 1, san)))].slice(0, 2).join(' ou ');
    return { saida, texto: `Saíste do repertório com ${jogada}.`, nota: `Em "${abertura}", a tua linha era ${escondida?.(jogo.chaves[n]!) ? 'outra' : certas}.`, tom: 'desvio' };
  }
  if (quem === 'adversario') {
    return { saida, texto: `Seguiste a tua linha até ele jogar ${jogada}.`, nota: `Em "${abertura}", ${sobreAResposta(pedido, saida)}.`, tom: 'certo' };
  }
  // Sem jogada a seguir, mas com a linha por acabar: foi a partida que acabou primeiro.
  if (esperadas.length > 0) return { saida, texto: 'Seguiste a tua linha até a partida acabar.', nota: `Em "${abertura}".`, tom: 'certo' };
  return { saida, texto: 'Seguiste a tua linha até ao fim!', nota: `Em "${abertura}". Daqui para a frente foi contigo.`, tom: 'certo' };
}

/** "Seguiste o teu repertório até à jogada 6", e quem saiu dele. */
export function falarDaSaida(pedido: PedidoDaSaida): HTMLElement[] {
  const { saida, texto, nota } = explicarSaida(pedido);
  const titulo = saida ? `Seguiste o teu repertório até à jogada ${ultimaDoRepertorio(saida, pedido.cor)}.` : 'O teu repertório';
  return [el('p', {}, el('strong', {}, titulo)), el('p', {}, texto), ...(nota ? [el('p', { className: 'nota' }, nota)] : [])];
}

/** O que fazer para treinar a resposta dele. */
function sobreAResposta({ jogo, cor, ligadas, todas, progresso }: PedidoDaSaida, { abertura, n, lance }: Saida): string {
  const onde = ondeHaResposta(todas, cor, jogo.chaves[n]!, lance!.uci, abertura);
  if (!onde) return 'a app não tem linhas para essa resposta. Daqui para a frente foi contigo';
  if (ligadas.has(onde.abertura)) return `essa resposta só se treina a partir do nível ${onde.nivel}`;
  const aPartirDe = onde.nivel > (progresso.nivelDasLinhas ?? NIVEL_DE_ORIGEM) ? ` a partir do nível ${onde.nivel}` : '';
  return `essa resposta treina-se noutro grupo${aPartirDe}: "${onde.abertura}". Podes ligá-lo em Aberturas`;
}
