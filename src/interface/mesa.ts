import type { Jogo, Lance } from '../regras/jogo.ts';
import { jogadaComNumero, notacaoPortuguesa } from '../regras/notacao.ts';
import type { Teoria } from '../treino/teoria.ts';
import { Avaliacoes } from '../vantagem/avaliacoes.ts';
import type { JogadaAvaliada } from '../vantagem/efeito.ts';
import { barraDeDesenho } from './barra-desenho.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { el, revelar } from './dom.ts';
import { icone } from './icones.ts';
import { ligarTeclado, listaDeJogadas } from './lista-jogadas.ts';
import { painelDaVantagem } from './painel-vantagem.ts';
import { faixaDoPasso, type Passo } from './passo.ts';
import type { Preferencias } from './preferencias.ts';
import { somDoLance, type Sons } from './sons.ts';
import { Tabuleiro } from './tabuleiro.ts';

export type Tom = 'normal' | 'certo' | 'desvio' | 'fora' | 'fim';

export const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export const botao = (texto: string, onclick: () => void, className = '') =>
  el('button', { type: 'button', className, onclick }, texto);

/** Como está o jogo neste momento. */
export interface JogoNaMesa {
  jogo: Jogo;
  podeMover: boolean;
  /** Riscar a última jogada, porque saiu da linha. */
  ultimaErrada?: boolean;
  /** Já acabou: mostrar o gráfico da partida. */
  acabou?: boolean;
}

export interface PedidoDaMesa {
  teoria: Teoria;
  preferencias: Preferencias;
  sons: Sons;
  /** Só quando faz parte do treino de hoje. */
  passo?: Passo | undefined;
  /** As contas que já vêm feitas de outro ecrã. */
  avaliacoes?: Avaliacoes | undefined;
  agora(): JogoNaMesa;
  aoMover(de: string, para: string, promocao?: string): void;
  aoVoltar(): void;
  /** As tuas jogadas já avaliadas, sempre que a mesa se volta a desenhar. */
  aoAvaliar?(minhas: JogadaAvaliada[]): void;
  /** O que dizer de uma jogada anterior. Sem isto, diz só qual é. */
  explicar?(n: number): { texto: string; nota: string };
}

/** O que cada ecrã junta à mesa. */
export interface ALaCarte {
  className?: string;
  /** Por cima do tabuleiro, antes da mensagem. */
  topo?: (HTMLElement | null)[];
  /** A mensagem fica por baixo do tabuleiro: com textos compridos, assim nada salta. */
  mensagemEmBaixo?: boolean;
  antesDasJogadas?: HTMLElement[];
  depoisDasJogadas?: HTMLElement[];
  botoes: HTMLElement[];
}

/**
 * O tabuleiro com tudo o que está sempre à volta dele: mensagem, barra de vantagem, pista, lista de
 * jogadas, desenhos e som. Quem o usa diz como está o jogo e o que fazer com cada jogada.
 */
export function mesaDeJogo({
  teoria,
  preferencias,
  sons,
  passo,
  avaliacoes = new Avaliacoes(),
  agora,
  aoMover,
  aoVoltar,
  aoAvaliar,
  explicar,
}: PedidoDaMesa) {
  let tabuleiro: Tabuleiro;
  let largarTeclado: () => void;
  let fechada = false;
  /** Quantas jogadas estão feitas na posição que andas a rever, ou null se vês o jogo. */
  let aRever: number | null = null;
  /** A jogada da pista, para a seta voltar quando voltares ao jogo. */
  let seta: string | null = null;
  /** Cancela o que estiver pendente (esperas e contas do motor) quando a situação muda. */
  let tarefa = new AbortController();

  const caixa = el('div', { className: 'tabuleiro' });
  const mensagem = el('p', { className: 'mensagem' });
  mensagem.setAttribute('role', 'status');
  const mensagemDoPassado = el('p', { className: 'mensagem', hidden: true });
  mensagemDoPassado.setAttribute('role', 'status');
  const pista = el('div', { className: 'pista', hidden: true });
  const jogadas = listaDeJogadas(irPara);
  const desenho = barraDeDesenho(() => tabuleiro);
  const vantagem = painelDaVantagem(avaliacoes, preferencias.barra, (n) => {
    irPara(n);
    // No telemóvel, o gráfico pode ter empurrado o tabuleiro para fora do ecrã.
    caixa.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  const qual = el('small', {});
  const nome = el('span', {});
  const botaoSom = el('button', { type: 'button', className: 'redondo', title: 'Som', onclick: trocarSom });
  botaoSom.setAttribute('aria-label', 'Som');

  function montar({
    className = '',
    topo = [],
    mensagemEmBaixo = false,
    antesDasJogadas = [],
    depoisDasJogadas = [],
    botoes,
  }: ALaCarte): HTMLElement {
    const mensagens = [mensagem, mensagemDoPassado];
    return el(
      'main',
      { className: `treino ${className}` },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, qual, nome), botaoSom),
      el('div', { className: 'mensagens' }, passo && faixaDoPasso(passo), ...topo, ...(mensagemEmBaixo ? [] : mensagens)),
      el('div', { className: 'mesa' }, caixa, vantagem.barra),
      el(
        'div',
        { className: 'painel' },
        ...(mensagemEmBaixo ? mensagens : []),
        vantagem.faixa,
        vantagem.grafico,
        ...antesDasJogadas,
        pista,
        jogadas.lista,
        jogadas.navegacao,
        ...depoisDasJogadas,
        el('p', { className: 'nota so-pc' }, 'Setas ← → do teclado: ver jogadas. Botão direito: desenhar.'),
      ),
      el('div', { className: 'barra' }, desenho.elemento, el('div', { className: 'botoes' }, ...botoes)),
    );
  }

  // ---------- O que se vê ----------

  function dizer(texto: string, tom: Tom = 'normal', extra: Node | string = ''): void {
    mensagem.className = `mensagem ${tom}`;
    mensagem.replaceChildren(el('span', {}, texto), typeof extra === 'string' && extra ? el('small', {}, extra) : extra);
  }

  /** Põe no tabuleiro o jogo, ou a jogada anterior que estiveres a rever. */
  function mostrar(): void {
    const { jogo, podeMover, ultimaErrada = false } = agora();
    const { historico } = jogo;
    const vista = jogo.vista(aRever ?? undefined);
    tabuleiro.mostrar(vista, podeMover && aRever === null ? jogo.destinos : undefined);
    tabuleiro.mostrarPista(aRever === null ? seta : null);
    jogadas.mostrar(historico, aRever ?? historico.length, ultimaErrada);
    mostrarVantagem();

    mensagem.hidden = aRever !== null;
    mensagemDoPassado.hidden = aRever === null;
    if (aRever === null) return;
    const { ultimo } = vista;
    const { texto, nota } = explicar?.(aRever) ?? {
      texto: ultimo ? `A ver ${jogadaComNumero(aRever, ultimo.san)}.` : 'A ver a posição inicial.',
      nota: 'É só para ver. Volta à última jogada para continuares.',
    };
    mensagemDoPassado.replaceChildren(el('span', {}, texto), el('small', {}, nota));
  }

  /** A barra e o efeito são sempre da posição que está à vista. */
  function mostrarVantagem(): void {
    const { jogo, acabou = false } = agora();
    const n = aRever ?? jogo.historico.length;
    const { cor, doRepertorio } = teoria;
    const minhas = vantagem.mostrar({ jogo, cor, n, acabou, doRepertorio, explicar: teoria.explicar(jogo.chaves[n]!) });
    aoAvaliar?.(minhas);
  }

  function irPara(posicao: number): void {
    aRever = posicao === agora().jogo.historico.length ? null : posicao;
    mostrar();
  }

  /** Uma jogada nova traz-te sempre de volta ao jogo. */
  function atualizar(): void {
    aRever = null;
    mostrar();
  }

  function limparPista(): void {
    pista.hidden = true;
    pista.replaceChildren();
    apontar(null);
  }

  function apontar(uci: string | null): void {
    seta = uci;
    tabuleiro.mostrarPista(aRever === null ? seta : null);
  }

  function mostrarPista(ideia: string, jogada?: { san: string; uci: string }, rotulo = 'Jogada'): void {
    if (aRever !== null) irPara(agora().jogo.historico.length);
    pista.replaceChildren(
      el('p', {}, ideia),
      ...(jogada ? [el('p', {}, `${rotulo}: `, el('strong', {}, notacaoPortuguesa(jogada.san)))] : []),
    );
    revelar(pista);
    if (jogada) apontar(jogada.uci);
  }

  // ---------- Som ----------

  function trocarSom(): void {
    preferencias.som = !preferencias.som;
    mostrarSom();
    sons.tocar('jogada');
  }

  function mostrarSom(): void {
    botaoSom.replaceChildren(icone(preferencias.som ? 'som' : 'semSom'));
    botaoSom.setAttribute('aria-pressed', String(preferencias.som));
  }

  // ---------- Jogar ----------

  async function moveu(de: string, para: string): Promise<void> {
    if (fechada) return;
    let promocao: string | undefined;
    if (agora().jogo.promove(de, para)) {
      const escolhida = await tabuleiro.escolherPromocao();
      if (fechada) return;
      if (!escolhida) return mostrar();
      promocao = escolhida;
    }
    aoMover(de, para, promocao);
  }

  return {
    avaliacoes,
    /** Para pôr entre os botões, onde desenhar fizer sentido. */
    botaoDesenhar: desenho.botao,
    montar,
    dizer,
    mostrar,
    irPara,
    mostrarVantagem,
    atualizar,
    apontar,
    mostrarPista,
    limparPista,

    chamar(novo: string, porCima = ''): void {
      qual.textContent = porCima;
      nome.textContent = novo;
    },

    /** O som de uma jogada acabada de fazer. */
    soar: (lance: Lance): void => sons.tocar(somDoLance(lance.san)),

    /** Cancela o que estava à espera e devolve o sinal da tarefa nova. */
    novaTarefa(): AbortSignal {
      tarefa.abort();
      tarefa = new AbortController();
      return tarefa.signal;
    },

    // O tabuleiro precisa de já estar na página para saber o seu tamanho.
    iniciar(): void {
      tabuleiro = new Tabuleiro(caixa, teoria.cor, {
        aoMover: (de, para) => void moveu(de, para),
        aoDesenhar: (quantos) => desenho.contar(quantos),
      });
      largarTeclado = ligarTeclado(jogadas);
      mostrarSom();
    },

    /** Devolve falso se já estava fechada. */
    fechar(): boolean {
      if (fechada) return false;
      fechada = true;
      largarTeclado();
      tarefa.abort();
      tabuleiro.destruir();
      return true;
    },
  };
}
