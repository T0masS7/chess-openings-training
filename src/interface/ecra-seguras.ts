import { carregarFeitio, Realista, type Feitio } from '../bot/realista.ts';
import type { Nivel } from '../niveis/niveis.ts';
import { JOGADAS_SEGURAS, RondaSegura, type Contas } from '../praticar/seguras.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { Cor } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import { pistaDoMotor } from '../treino/pista-do-motor.ts';
import { eErro } from '../vantagem/efeito.ts';
import { el, revelar } from './dom.ts';
import { ligarTeclado } from './lista-jogadas.ts';
import { mesaSimples } from './mesa-simples.ts';
import { esperar } from './mesa.ts';
import { motorDoBot } from './motor-da-app.ts';
import type { Ecra } from './navegacao.ts';
import { painelPorque } from './painel-porque.ts';
import { somDoLance, type Sons } from './sons.ts';
import { Tabuleiro } from './tabuleiro.ts';

const CONTAS = { profundidade: 14, tempoMs: 1500 };
const ESPERA_DO_BOT_MS = 450;

/** De onde se começa: quase sempre, o fim de uma linha. */
export interface ComecoSeguro {
  fen: string;
  cor: Cor;
  /** A abertura, para saberes de onde vem a posição. */
  nome: string;
}

export interface PedidoDasSeguras {
  /** Cada ronda pede uma posição. */
  comeco(): ComecoSeguro;
  /** Como se chama pedir outra posição, e o que faz. Sem isto, começa outra ronda aqui. */
  outra?: { nome: string; abrir(): void };
  /** O adversário joga como os jogadores deste nível. */
  nivel: Nivel;
  progresso: Progresso;
  sons: Sons;
  aoVoltar(): void;
}

/** "10 jogadas seguras": jogar a partir do fim de uma linha sem perder material. */
export function ecraSeguras({ comeco, outra, nivel, progresso, sons, aoVoltar }: PedidoDasSeguras): Ecra {
  let ronda: RondaSegura;
  let onde: ComecoSeguro;
  let tabuleiro: Tabuleiro;
  let feitio: Feitio | null = null;
  /** O que o motor acha da posição em que estás a pensar. */
  let antes: Promise<Contas | null> = Promise.resolve(null);
  let tarefa = new AbortController();
  let largarTeclado: (() => void) | undefined;
  let saiu = false;

  const conta = el('p', { className: 'efeito' });
  const pista = el('div', { className: 'pista', hidden: true });
  const porque = painelPorque({
    motor: motorDoBot,
    demonstrar({ vista, sinais }) {
      if (saiu) return;
      tabuleiro.mostrar(vista);
      tabuleiro.sinais(sinais);
    },
  });
  const mesa = mesaSimples({
    titulo: `${JOGADAS_SEGURAS} jogadas seguras`,
    painel: [el('div', { className: 'faixa' }, conta), porque.elemento, pista],
    aoVoltar,
  });

  const novaTarefa = (): AbortSignal => {
    tarefa.abort();
    tarefa = new AbortController();
    return tarefa.signal;
  };
  const analisar = async (sinal: AbortSignal): Promise<Contas> => {
    const [melhor] = await motorDoBot.obter().analisar({ ...ronda.jogo.percurso, ...CONTAS }, sinal);
    if (!melhor) throw new Error('O motor não deu uma avaliação.');
    return melhor;
  };

  function mostrar(): void {
    const { jogo, estado, seguras } = ronda;
    porque.fechar();
    tabuleiro.sinais({});
    tabuleiro.mostrar(jogo.vista(), estado === 'vez-do-utilizador' ? jogo.destinos : undefined);
    pista.hidden = true;
    conta.replaceChildren(`Seguras: ${seguras} de ${JOGADAS_SEGURAS}`);
  }

  function comecar(): void {
    novaTarefa();
    onde = comeco();
    ronda = new RondaSegura(onde.fen, onde.cor);
    tabuleiro.virar(onde.cor);
    mostrar();
    const nota = 'Antes de cada jogada, vê o que ele pode comer.';
    if (ronda.estado === 'vez-do-bot') void jogaOBot(`Joga ${JOGADAS_SEGURAS} vezes sem perder material.`, nota);
    else aTuaVez(`Joga ${JOGADAS_SEGURAS} vezes sem perder material.`, nota);
  }

  const repetir: [string, () => void] = ['Outra posição', () => (outra ? outra.abrir() : comecar())];
  const deNovo = (): [string, () => void][] => [outra ? [outra.nome, outra.abrir] : repetir];

  function aTuaVez(texto: string, nota = ''): void {
    const sinal = novaTarefa();
    mesa.dizer(texto, 'normal', nota);
    mesa.mostrarBotoes(['Pista', () => void pedirPista()], ...deNovo());
    antes = analisar(sinal).catch(() => null);
  }

  async function aoMover(de: string, para: string): Promise<void> {
    if (ronda.estado !== 'vez-do-utilizador') return;
    let promocao: string | undefined;
    if (ronda.jogo.promove(de, para)) {
      const escolhida = await tabuleiro.escolherPromocao();
      if (saiu) return;
      if (!escolhida) return mostrar();
      promocao = escolhida;
    }
    const lance = ronda.jogo.jogar(de, para, promocao);
    mostrar();
    if (!lance) return;
    sons.tocar(somDoLance(lance.san));
    void verSeFoiSegura();
  }

  async function verSeFoiSegura(): Promise<void> {
    mesa.dizer('A ver se é segura…');
    mesa.mostrarBotoes();
    // Ainda sem cancelar: as contas de antes da jogada podem não ter acabado.
    const deAntes = await antes;
    const sinal = novaTarefa();
    try {
      if (!deAntes) throw new Error('Faltam as contas de antes da jogada.');
      const segura = ronda.julgar(deAntes, ronda.jogo.fim ? null : await analisar(sinal));
      if (sinal.aborted) return;
      if (!segura) return falhaste();
      if (ronda.estado === 'conseguiste') return conseguiste();
      await jogaOBot();
    } catch {
      if (sinal.aborted || saiu) return;
      motorDoBot.reiniciar();
      mesa.dizer('Não consegui avaliar a jogada.', 'desvio', 'Não conta como erro.');
      mesa.mostrarBotoes(['Tentar outra vez', tentarDeNovo], ...deNovo());
    }
  }

  function tentarDeNovo(): void {
    if (ronda.jogo.vez !== ronda.cor) ronda.jogo.desfazer();
    mostrar();
    aTuaVez('É a tua vez.');
  }

  async function jogaOBot(texto = '', nota = ''): Promise<void> {
    const sinal = novaTarefa();
    if (!texto) mostrar();
    mesa.dizer(texto || 'Segura. Ele está a pensar…', texto ? 'normal' : 'certo', nota);
    mesa.mostrarBotoes();
    try {
      feitio ??= await carregarFeitio(nivel);
      const pensar = new Realista(motorDoBot.obter(), feitio).pensar(ronda.jogo, sinal);
      const [uci] = await Promise.all([pensar, esperar(ESPERA_DO_BOT_MS)]);
      if (sinal.aborted) return;
      const lance = ronda.jogo.jogarUci(uci)!;
      sons.tocar(somDoLance(lance.san));
      mostrar();
      if (ronda.estado === 'conseguiste') return conseguiste();
      if (ronda.estado === 'falhaste') return falhaste();
      const jogou = `Ele jogou ${notacaoPortuguesa(lance.san)}.`;
      aTuaVez(texto || `${jogou} É a tua vez.`, texto ? `${jogou} ${nota}` : nota);
    } catch {
      if (sinal.aborted || saiu) return;
      motorDoBot.reiniciar();
      mesa.dizer('O bot não conseguiu jogar.', 'desvio');
      mesa.mostrarBotoes(['Tentar outra vez', () => void jogaOBot(texto, nota)]);
    }
  }

  function falhaste(): void {
    mostrar();
    sons.tocar('erro');
    const { falha, seguras } = ronda;
    const antesDisso = `Fizeste ${seguras === 1 ? '1 jogada segura' : `${seguras} jogadas seguras`}.`;
    if (!falha) {
      mesa.dizer('Levaste xeque-mate.', 'desvio', antesDisso);
      return mesa.mostrarBotoes(...deNovo());
    }
    const jogada = notacaoPortuguesa(falha.lance.san);
    mesa.dizer(falha.porque === 'mate' ? `${jogada} deixa-o dar xeque-mate.` : `${jogada} perde material.`, 'desvio', antesDisso);
    mesa.mostrarBotoes(['Voltar atrás', voltarAtras], ...deNovo());
    const { fen, lance, efeito, castigo, melhor } = falha;
    // A peça que ele tinha acabado de comer: retomá-la não é ganhar uma peça.
    const trocada = ronda.jogo.historico.at(-2)?.captura ?? null;
    // Aqui perder material é sempre um erro, mesmo que estejas a ganhar por muito.
    const classe = eErro(efeito) ? efeito : 'erro';
    void porque.abrir({ fen, jogada: lance.uci, classe, castigo, melhor, trocada }, novaTarefa());
  }

  function voltarAtras(): void {
    ronda.voltarAtras();
    mostrar();
    aTuaVez('Tenta outra jogada.', 'Podes continuar, mas já não conta para o recorde.');
  }

  function conseguiste(): void {
    mostrar();
    sons.tocar('fim');
    const { comAjuda, jogo } = ronda;
    if (!comAjuda) progresso.baterRecorde('seguras', progresso.recorde('seguras') + 1);
    const vezes = progresso.recorde('seguras');
    const nota = comAjuda ? 'Desta vez tiveste ajuda. Tenta outra vez sem ela.' : `Sem ajuda. Já o conseguiste ${vezes === 1 ? '1 vez' : `${vezes} vezes`}.`;
    const fim = jogo.fim && (jogo.fim.vencedor ? 'Xeque-mate! Ganhaste.' : 'A partida acabou empatada, sem perderes material.');
    mesa.dizer(fim || `${JOGADAS_SEGURAS} jogadas seguras!`, 'fim', nota);
    mesa.mostrarBotoes(...deNovo(), ['Repetir esta', repetirEsta]);
  }

  function repetirEsta(): void {
    const esta = onde;
    ronda = new RondaSegura(esta.fen, esta.cor);
    mostrar();
    if (ronda.estado === 'vez-do-bot') void jogaOBot('Outra vez, da mesma posição.');
    else aTuaVez('Outra vez, da mesma posição.');
  }

  async function pedirPista(): Promise<void> {
    const sinal = tarefa.signal;
    await antes; // O motor faz uma conta de cada vez.
    if (sinal.aborted) return;
    try {
      const { ideia } = await pistaDoMotor(motorDoBot.obter(), ronda.jogo, sinal);
      if (sinal.aborted) return;
      ronda.comAjuda = true; // Só agora: se jogares antes de ela aparecer, não te ajudou.
      pista.replaceChildren(el('p', {}, ideia));
      revelar(pista);
      mesa.mostrarBotoes(...deNovo());
    } catch {
      if (sinal.aborted || saiu) return;
      motorDoBot.reiniciar();
      mesa.dizer('Não consegui calcular uma pista.', 'desvio');
    }
  }

  return {
    elemento: mesa.elemento,
    iniciar: () => {
      onde = comeco();
      tabuleiro = new Tabuleiro(mesa.caixa, onde.cor, { aoMover: (de, para) => void aoMover(de, para), aoDesenhar: () => {} });
      largarTeclado = ligarTeclado({ andar: (passo) => void porque.andar(passo) });
      comecar();
    },
    fechar: () => {
      saiu = true;
      largarTeclado?.();
      tarefa.abort();
      tabuleiro?.destruir();
    },
  };
}
