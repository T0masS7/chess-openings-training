import { motivoDoErro } from '../partidas/para-guardar.ts';
import type { PartidaGuardada } from '../partidas/partida-guardada.ts';
import { resumoDaPartida, type JogadaDoResumo } from '../partidas/resumo.ts';
import type { Revisao } from '../partidas/revisao.ts';
import { dizerOTempo, tempoNosErros } from '../partidas/tempo.ts';
import type { Jogo } from '../regras/jogo.ts';
import type { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { el } from './dom.ts';
import { aQueNivel } from './nivel-jogado.ts';
import { painelDoResumo } from './resumo-partida.ts';
import type { Sinais } from './tabuleiro.ts';

export interface PedidoDoFim {
  partida: PartidaGuardada;
  jogo: Jogo;
  avaliacoes: Avaliacoes;
  doRepertorio(chave: string, uci: string): boolean;
  revisao: Revisao;
  /** As partidas da mesma lista, para a média do rating. */
  todas: readonly PartidaGuardada[];
  /** Leva o tabuleiro até uma jogada. */
  aoIr(n: number): void;
}

/** O sítio do resumo, igual na revisão e nas partidas contra o bot. Está vazio até haver contas. */
export function fimDaPartida() {
  const elemento = el('div', { hidden: true });
  let jogadas: readonly JogadaDoResumo[] = [];
  let marcar: ((n: number) => void) | null = null;

  return {
    elemento,

    mostrar({ partida, jogo, avaliacoes, doRepertorio, revisao, todas, aoIr }: PedidoDoFim): void {
      const { cor, desde, analise } = partida;
      const resumo = resumoDaPartida({ jogo, cor, avaliacoes, doRepertorio, desde });
      jogadas = resumo.jogadas;
      const quantas = revisao.oportunidadesPorGuardar;
      const tempo = tempoNosErros(partida, revisao.erros.map(({ n }) => n));
      const painel = painelDoResumo({
        resumo,
        porque: (resumo.aPior && motivoDoErro(jogo, resumo.aPior, analise)?.frase) ?? '',
        rating: aQueNivel(partida, todas),
        tempo: tempo && dizerOTempo(tempo),
        aoIr,
        porGuardar: quantas > 0 ? { quantas, guardar: () => revisao.guardarOportunidades() } : undefined,
      });
      marcar = painel.marcar;
      elemento.replaceChildren(painel.elemento);
      elemento.hidden = false;
    },

    /** Enquanto as contas não chegam. */
    esperar(aviso: HTMLElement): void {
      elemento.replaceChildren(aviso);
      elemento.hidden = false;
    },

    esconder: (): void => void (elemento.hidden = true),
    marcar: (n: number): void => marcar?.(n),
    jogada: (n: number): JogadaDoResumo | undefined => jogadas.find((j) => j.n === n),

    /** O sinal a pôr no tabuleiro: aqui também se veem os das jogadas dele. */
    sinal(n: number): Sinais['icone'] {
      const jogada = jogadas.find((j) => j.n === n);
      return jogada ? { casa: jogada.lance.para, classe: jogada.classe } : null;
    },
  };
}
