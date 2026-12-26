import type { Jogo, Lance, Vista } from '../regras/jogo.ts';
import { jogadaComNumero, notacaoPortuguesa } from '../regras/notacao.ts';
import type { Teoria } from '../treino/teoria.ts';
import { Avaliacoes, type Avaliada } from '../vantagem/avaliacoes.ts';
import type { JogadaAvaliada } from '../vantagem/efeito.ts';
import { barraDeDesenho } from './barra-desenho.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { barraDeBotoes, el, revelar } from './dom.ts';
import { icone } from './icones.ts';
import { ligarTeclado, listaDeJogadas, type SinaisDaLista } from './lista-jogadas.ts';
import { aparecer, comoDeslizar, medirPassos } from './movimento.ts';
import { aTua, painelDaVantagem, type ComIcone } from './painel-vantagem.ts';
import { faixaDoPasso, type Passo } from './passo.ts';
import type { Preferencias } from './preferencias.ts';
import { somDoLance, type Sons } from './sons.ts';
import { painelPorque, type PainelPorque, type PedidoDoPorque } from './painel-porque.ts';
import { Tabuleiro, type Sinais } from './tabuleiro.ts';

export type Tom = 'normal' | 'certo' | 'desvio' | 'fora' | 'fim';

/** Com o motor a arrancar, ou num telemóvel lento, a barra não pode ficar parada mais do que isto. */
const DEMORA_DO_MOTOR_MS = 1000;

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
  /** Que jogada leva o ícone, no tabuleiro e no texto por baixo. Sem isto, é a tua, se já se souber quanto valeu. */
  comIcone?: ComIcone;
  /** Que jogadas levam um ícone pequeno na lista, pelo seu número. */
  icones?(): SinaisDaLista;
  /** Sempre que muda a posição que está à vista. */
  aoVer?(n: number): void;
  /** Para o painel "Porquê?" pedir contas e guardá-las. */
  porque?: Omit<PedidoDoPorque, 'demonstrar'>;
  /** A explicação sai ao andares para outra jogada? Sem isto, fica à vista. */
  porqueSaiAoAndar?(): boolean;
  /** Tocaste numa jogada, na lista ou no gráfico. Ela já está à vista. As setas não contam: são só para andar. */
  aoTocarNaJogada?(n: number): void;
  /** O que fazer ao tocar no texto da jogada, por baixo do tabuleiro. */
  aoTocarNoEfeito?(jogada: JogadaAvaliada): (() => void) | undefined;
}

/** O que cada ecrã junta à mesa. */
export interface ALaCarte {
  className?: string;
  /** Um ecrã inteiro no lugar do tabuleiro, como o resumo. Só se vê com a classe `no-resumo`. */
  vista?: HTMLElement;
  /** Um botão em cima, ao lado do nome. */
  noTopo?: HTMLElement;
  /** Por cima do tabuleiro, antes da mensagem. */
  topo?: (HTMLElement | null)[];
  /** A mensagem fica por baixo do tabuleiro: com textos compridos, assim nada salta. */
  mensagemEmBaixo?: boolean;
  /** Logo a seguir à lista das jogadas, por cima do gráfico. */
  resumo?: HTMLElement;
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
  comIcone = aTua,
  icones,
  aoVer,
  porque: doPorque,
  porqueSaiAoAndar = () => false,
  aoTocarNaJogada,
  aoTocarNoEfeito,
}: PedidoDaMesa) {
  let tabuleiro: Tabuleiro;
  let largarTeclado: () => void;
  let fechada = false;
  /** Quantas jogadas estão feitas na posição que andas a rever, ou null se vês o jogo. */
  let aRever: number | null = null;
  const passouDepressa = medirPassos();
  let depressa = false;
  /** A jogada da pista, para a seta voltar quando voltares ao jogo. */
  let seta: string | null = null;
  /** Uma posição que não é do jogo: o painel "Porquê?" está a mostrar o que vinha a seguir. */
  let noTabuleiro: Sinais['icone'] = null;
  let ecra: HTMLElement;
  let demonstracao: { vista: Vista; sinais: Sinais } | null = null;
  /** As posições que o motor está a ver agora. O valor provisório só se usa se ele estiver a demorar. */
  const emContas = new Map<string, { provisoria?: Avaliada; mostrar: boolean }>();
  /** Cancela o que estiver pendente (esperas e contas do motor) quando a situação muda. */
  let tarefa = new AbortController();

  const caixa = el('div', { className: 'tabuleiro' });
  const mensagem = el('p', { className: 'mensagem' });
  mensagem.setAttribute('role', 'status');
  const mensagemDoPassado = el('p', { className: 'mensagem do-passado', hidden: true });
  mensagemDoPassado.setAttribute('role', 'status');
  const pista = el('div', { className: 'pista', hidden: true });
  const jogadas = listaDeJogadas(irPara, undefined, tocar);
  const porque: PainelPorque | null = doPorque
    ? painelPorque({
        ...doPorque,
        demonstrar(nova) {
          if (fechada) return;
          mostrarOTabuleiro('start');
          demonstracao = nova;
          mostrar();
        },
        aoFechar() {
          demonstracao = null;
          mostrar();
        },
      })
    : null;
  const desenho = barraDeDesenho(() => tabuleiro);
  const vantagem = painelDaVantagem(avaliacoes, preferencias.barra, (n) => {
    irPara(n);
    mostrarOTabuleiro();
    aoTocarNaJogada?.(n);
  });
  const qual = el('small', {});
  const nome = el('span', { className: 'nome-do-ecra' });
  const botaoSom = el('button', { type: 'button', className: 'redondo', title: 'Som', onclick: trocarSom });
  botaoSom.setAttribute('aria-label', 'Som');

  function montar({
    className = '',
    vista,
    noTopo,
    topo = [],
    mensagemEmBaixo = false,
    resumo,
    antesDasJogadas = [],
    depoisDasJogadas = [],
    botoes,
  }: ALaCarte): HTMLElement {
    const mensagens = [mensagem, mensagemDoPassado];
    ecra = el(
      'main',
      { className: `treino ${className}` },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, qual, nome), noTopo, botaoSom),
      vista,
      el('div', { className: 'mensagens' }, passo && faixaDoPasso(passo), ...topo, ...(mensagemEmBaixo ? [] : mensagens)),
      el('div', { className: 'mesa' }, caixa, vantagem.barra),
      el(
        'div',
        { className: 'painel' },
        // Logo abaixo do tabuleiro: nada do que aparece a seguir as empurra.
        jogadas.navegacao,
        ...(mensagemEmBaixo ? mensagens : []),
        vantagem.faixa,
        ...(porque ? [porque.elemento] : []),
        pista,
        ...antesDasJogadas,
        jogadas.lista,
        ...(resumo ? [resumo] : []),
        vantagem.grafico,
        ...depoisDasJogadas,
        el('p', { className: 'nota so-pc' }, 'Setas ← → do teclado: ver jogadas. Botão direito: desenhar.'),
      ),
      el('div', { className: 'barra' }, desenho.elemento, barraDeBotoes(...botoes)),
    );
    return ecra;
  }

  // ---------- O que se vê ----------

  function dizer(texto: string, tom: Tom = 'normal', extra: Node | string = ''): void {
    mensagem.className = `mensagem ${tom}`;
    mensagem.replaceChildren(el('span', {}, texto), typeof extra === 'string' && extra ? el('small', {}, extra) : extra);
    aparecer(mensagem);
  }

  /** Põe no tabuleiro o jogo, ou a jogada anterior que estiveres a rever. */
  function mostrar(): void {
    const { jogo, podeMover, ultimaErrada = false } = agora();
    const { historico } = jogo;
    const vista = jogo.vista(aRever ?? undefined);
    jogadas.mostrar(historico, aRever ?? historico.length, ultimaErrada, icones?.());
    // A barra e o efeito são da posição do jogo: ao lado de outra posição, só confundiam.
    vantagem.faixa.hidden = demonstracao !== null;
    if (demonstracao) tabuleiro.mostrar(demonstracao.vista);
    else tabuleiro.mostrar(vista, podeMover && aRever === null ? jogo.destinos : undefined);
    mostrarVantagem();
    aoVer?.(aRever ?? historico.length);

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

  /** A barra, o efeito e o sinal são sempre da posição do jogo que está à vista. */
  function mostrarVantagem(): void {
    const { jogo, acabou = false } = agora();
    const n = aRever ?? jogo.historico.length;
    const { cor, doRepertorio } = teoria;
    const chave = jogo.chaves[n]!;
    const contas = emContas.get(chave);
    const { minhas, comIcone: jogada } = vantagem.mostrar({
      ...{ jogo, cor, n, acabou, doRepertorio, comIcone, aoTocarNoEfeito, explicar: teoria.explicar(chave), depressa },
      emContas: contas && { provisoria: contas.mostrar ? contas.provisoria : undefined },
    });
    vantagem.barra.classList.toggle('de-outra-posicao', demonstracao !== null);
    noTabuleiro = jogada ? { casa: jogada.lance.para, classe: jogada.classe } : null;
    pintarSinais();
    aoAvaliar?.(minhas);
  }

  /**
   * O motor começou a ver a posição do jogo: até acabar, a barra fica onde está. Mostra só o valor final, para haver
   * um movimento por jogada. Se demorar demais, mostra o que já souber. Devolve onde ir deixando as contas a meio.
   */
  function aCalcular(chave: string, contas: Promise<unknown>): (provisoria: Avaliada) => void {
    const estas: { provisoria?: Avaliada; mostrar: boolean } = { mostrar: false };
    emContas.set(chave, estas);
    let demora = false;
    const mostrarJa = () => {
      if (!demora || estas.mostrar || !estas.provisoria || fechada) return;
      estas.mostrar = true;
      mostrarVantagem();
    };
    const relogio = setTimeout(() => ((demora = true), mostrarJa()), DEMORA_DO_MOTOR_MS);
    const acabar = () => {
      clearTimeout(relogio);
      if (emContas.get(chave) === estas) emContas.delete(chave);
      if (!fechada) mostrarVantagem();
    };
    contas.then(acabar, acabar);
    // Para a barra saber já que há contas a caminho.
    mostrarVantagem();
    return (provisoria) => {
      estas.provisoria = provisoria;
      mostrarJa();
    };
  }

  const pintarSinais = (): void =>
    tabuleiro.sinais(demonstracao?.sinais ?? { pista: aRever === null ? seta : null, icone: noTabuleiro });

  /** No telemóvel, o que está por baixo pode ter empurrado o tabuleiro para fora do ecrã. */
  function mostrarOTabuleiro(block: ScrollLogicalPosition = 'nearest'): void {
    // No PC, o painel está ao lado: fica-se no cimo, onde está o botão do resumo. No telemóvel, está por baixo, e o espaço é dele.
    const aoLado = ecra.querySelector('.painel')!.getBoundingClientRect().left > caixa.getBoundingClientRect().left;
    if (block === 'start' && aoLado) window.scrollTo({ top: 0, behavior: comoDeslizar() });
    else caixa.scrollIntoView({ block, behavior: comoDeslizar() });
  }

  function tocar(n: number): void {
    irPara(n);
    aoTocarNaJogada?.(n);
  }

  function irPara(posicao: number): void {
    if (porqueSaiAoAndar()) porque?.fechar();
    else porque?.largar();
    demonstracao = null;
    aRever = posicao === agora().jogo.historico.length ? null : posicao;
    depressa = passouDepressa();
    caixa.classList.toggle('depressa', depressa);
    mostrar();
  }

  /** Uma jogada nova traz-te sempre de volta ao jogo. */
  function atualizar(): void {
    porque?.fechar();
    demonstracao = null;
    aRever = null;
    depressa = false;
    caixa.classList.remove('depressa');
    mostrar();
  }

  function limparPista(): void {
    pista.hidden = true;
    pista.replaceChildren();
    apontar(null);
  }

  function apontar(uci: string | null): void {
    seta = uci;
    pintarSinais();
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
    porque,
    /** O tabuleiro está a mostrar uma explicação, e não o jogo. */
    aDemonstrar: (): boolean => demonstracao !== null,
    /** Para pôr entre os botões, onde desenhar fizer sentido. */
    botaoDesenhar: desenho.botao,
    montar,
    dizer,
    mostrar,
    irPara,
    mostrarOTabuleiro,
    mostrarVantagem,
    aCalcular,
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

    /** O resumo ocupa o ecrã todo: o tabuleiro sai da vista, e as setas do teclado não lhe mexem. */
    noResumo(aberto: boolean): void {
      ecra.classList.toggle('no-resumo', aberto);
      tabuleiro.esconder(aberto);
    },

    // O tabuleiro precisa de já estar na página para saber o seu tamanho.
    iniciar(): void {
      tabuleiro = new Tabuleiro(caixa, teoria.cor, {
        aoMover: (de, para) => void moveu(de, para),
        aoDesenhar: (quantos) => desenho.contar(quantos),
      });
      largarTeclado = ligarTeclado({
        andar: (passo) => {
          if (ecra.classList.contains('no-resumo')) return false;
          if (!porque?.andar(passo)) jogadas.andar(passo);
          return true;
        },
      });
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
