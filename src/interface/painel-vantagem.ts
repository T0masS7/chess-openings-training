import type { Cor, Jogo } from '../regras/jogo.ts';
import type { Avaliacoes, Avaliada } from '../vantagem/avaliacoes.ts';
import { jogadasAvaliadas, type JogadaAvaliada } from '../vantagem/efeito.ts';
import { doLado, type Explicacao } from '../vantagem/vantagem.ts';
import { vantagens } from '../vantagem/vantagens.ts';
import { barraDeVantagem } from './barra-vantagem.ts';
import { el } from './dom.ts';
import { etiquetaDoEfeito } from './efeitos.ts';
import { graficoDaVantagem, type GraficoDaVantagem } from './grafico-vantagem.ts';

export interface PainelDaVantagem {
  barra: HTMLElement;
  /** O valor da posição e o efeito da tua última jogada. */
  faixa: HTMLElement;
  /** Só aparece no fim da partida. */
  grafico: HTMLElement;
  /** Mostra tudo para a posição depois de `n` jogadas. Devolve as tuas jogadas já avaliadas. */
  mostrar(estado: EstadoDoJogo): JogadaAvaliada[];
}

export interface EstadoDoJogo {
  jogo: Jogo;
  cor: Cor;
  n: number;
  /** A partida acabou: mostrar o gráfico. */
  acabou: boolean;
  doRepertorio(chave: string, uci: string): boolean;
  /** Como dizer em palavras o valor da posição à vista. */
  explicar: Explicacao;
  /** Estás a andar depressa pelas jogadas. */
  depressa?: boolean;
  /** O motor ainda está a ver a posição à vista. O valor provisório só vem se ele estiver a demorar. */
  emContas?: { provisoria?: Avaliada | undefined } | undefined;
}

/** Junta a barra, o efeito de cada jogada e o gráfico do fim: são três formas de ver o mesmo. */
export function painelDaVantagem(
  avaliacoes: Avaliacoes,
  comBarra: boolean,
  aoIr: (n: number) => void,
): PainelDaVantagem {
  const barra = barraDeVantagem('brancas', comBarra);
  const efeito = el('p', { className: 'efeito' });
  efeito.setAttribute('role', 'status');
  const faixa = el('div', { className: 'faixa da-vantagem' }, barra.valor, efeito);
  const caixaDoGrafico = el('div', { hidden: true });
  let grafico: GraficoDaVantagem | null = null;
  /** O que está escrito, para só mexer na página quando muda. */
  let [escrito, desenhado] = ['', ''];

  function mostrarEfeito(jogada: JogadaAvaliada | undefined, eAMelhor: boolean): void {
    const novo = jogada ? JSON.stringify([jogada, eAMelhor]) : '';
    if (novo === escrito) return;
    escrito = novo;
    efeito.replaceChildren(...(jogada ? etiquetaDoEfeito(jogada, eAMelhor) : []));
  }

  function mostrarGrafico(pontos: (number | undefined)[], minhas: JogadaAvaliada[], n: number): void {
    const novo = JSON.stringify(pontos);
    if (novo !== desenhado || !grafico) {
      desenhado = novo;
      grafico = graficoDaVantagem(pontos, minhas, aoIr);
      caixaDoGrafico.replaceChildren(grafico.elemento);
    }
    grafico.marcar(n);
  }

  return {
    barra: barra.elemento,
    faixa,
    grafico: caixaDoGrafico,
    mostrar({ jogo, cor, n, acabou, doRepertorio, explicar, depressa, emContas }) {
      const todas = vantagens(jogo, avaliacoes);
      const minhas = jogadasAvaliadas(jogo, cor, todas, doRepertorio);
      barra.virar(cor);
      barra.mostrar(todas[n] ?? emContas?.provisoria, { explicar, aPensar: emContas !== undefined, depressa });
      // No jogo, a tua última jogada fica à vista enquanto o bot responde.
      const noJogo = n === jogo.historico.length;
      const aVista = minhas.find((m) => m.n === n || (noJogo && m.n === n - 1));
      mostrarEfeito(aVista, aVista !== undefined && todas[aVista.n - 1]?.melhor === aVista.lance.uci);
      caixaDoGrafico.hidden = !acabou;
      if (acabou) mostrarGrafico(todas.map((v) => v && doLado(v.pontos, cor)), minhas, n);
      return minhas;
    },
  };
}
