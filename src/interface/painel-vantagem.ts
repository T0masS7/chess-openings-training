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
  /** Mostra tudo para a posição depois de `n` jogadas. */
  mostrar(estado: EstadoDoJogo): {
    /** As tuas jogadas já avaliadas. */
    minhas: JogadaAvaliada[];
    /** A que leva o ícone no tabuleiro. O texto por baixo é o dela. */
    comIcone: JogadaAvaliada | undefined;
  };
}

/** Que jogada leva o ícone, com `n` feitas. */
export type ComIcone = (n: number, minhas: readonly JogadaAvaliada[]) => JogadaAvaliada | undefined;
/** Sem se dizer outra coisa, é a tua que acabou de ser feita. */
export const aTua: ComIcone = (n, minhas) => minhas.find((m) => m.n === n);

export interface EstadoDoJogo {
  jogo: Jogo;
  cor: Cor;
  n: number;
  /** A partida acabou: mostrar o gráfico. */
  acabou: boolean;
  doRepertorio(chave: string, uci: string): boolean;
  /** Que jogada leva o ícone, com `n` feitas: é a mesma que se diz por baixo. */
  comIcone: ComIcone;
  /** O que fazer ao tocar no texto dessa jogada. Sem isto, é só texto. */
  aoTocarNoEfeito?: ((jogada: JogadaAvaliada) => (() => void) | undefined) | undefined;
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

  let tocar: (() => void) | undefined;

  function mostrarEfeito(jogada: JogadaAvaliada | undefined, dele: boolean, aoTocar: (() => void) | undefined): void {
    tocar = aoTocar;
    const novo = jogada ? JSON.stringify([jogada, dele, aoTocar !== undefined]) : '';
    if (novo === escrito) return;
    escrito = novo;
    const texto = jogada ? etiquetaDoEfeito(jogada, dele) : [];
    if (!jogada || !aoTocar) return efeito.replaceChildren(...texto);
    const botao = el('button', { type: 'button', className: 'ver-porque', onclick: () => tocar?.() }, ...texto);
    botao.append(el('span', { className: 'so-leitor' }, '. Porquê?'));
    efeito.replaceChildren(botao);
  }

  function mostrarGrafico(pontos: (number | undefined)[], minhas: JogadaAvaliada[], n: number): void {
    const novo = JSON.stringify([pontos, minhas.map(({ classe }) => classe)]);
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
    mostrar({ jogo, cor, n, acabou, doRepertorio, comIcone, aoTocarNoEfeito, explicar, depressa, emContas }) {
      const todas = vantagens(jogo, avaliacoes);
      const minhas = jogadasAvaliadas(jogo, cor, todas, doRepertorio);
      barra.virar(cor);
      barra.mostrar(todas[n] ?? emContas?.provisoria, { explicar, aPensar: emContas !== undefined, depressa });
      // No jogo, a tua última jogada fica à vista enquanto o bot responde.
      const noJogo = n === jogo.historico.length;
      const noTabuleiro = comIcone(n, minhas);
      const dita = noTabuleiro ?? minhas.find((m) => m.n === n || (noJogo && m.n === n - 1));
      mostrarEfeito(dita, dita !== undefined && dita.lance.cor !== cor, dita && aoTocarNoEfeito?.(dita));
      caixaDoGrafico.hidden = !acabou;
      // Os pontos do gráfico também dizem o mesmo que os ícones.
      if (acabou) mostrarGrafico(todas.map((v) => v && doLado(v.pontos, cor)), minhas.map((m) => comIcone(m.n, minhas) ?? m), n);
      return { minhas, comIcone: noTabuleiro };
    },
  };
}
