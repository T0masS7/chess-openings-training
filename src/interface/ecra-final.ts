import { sortearPosicao, type Final } from '../praticar/finais.ts';
import { TreinoDeFinal } from '../praticar/treino-de-final.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { Lance } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import { pistaDoMotor } from '../treino/pista-do-motor.ts';
import type { Pista } from '../treino/treino.ts';
import { linhaDaFonte } from './detalhes-da-linha.ts';
import { el, revelar } from './dom.ts';
import { mesaSimples } from './mesa-simples.ts';
import { esperar } from './mesa.ts';
import { motorDoBot } from './motor-da-app.ts';
import type { Ecra } from './navegacao.ts';
import { somDoLance, type Sons } from './sons.ts';
import { Tabuleiro } from './tabuleiro.ts';

/** O motor joga sempre o melhor que sabe: são poucas peças, e chega-lhe pouco tempo. */
const CONTAS = { profundidade: 20, tempoMs: 400 };
const ESPERA_DO_MOTOR_MS = 350;

const PEDIDO: Record<Final['objetivo'], string> = {
  mate: 'Dá xeque-mate ao rei dele.',
  promover: 'Leva o peão até ao fim e faz uma dama.',
  empatar: 'Não o deixes ganhar.',
};
const DEIXASTE_FUGIR: Record<Final['objetivo'], string> = {
  mate: 'Assim já não ganhas.',
  promover: 'Assim já não ganhas.',
  empatar: 'Assim ele ganha.',
};

export interface PedidoDoFinal {
  final: Final;
  progresso: Progresso;
  sons: Sons;
  aoVoltar(): void;
}

/** Um final contra o motor. Se deixares fugir, a app diz logo e podes voltar atrás. */
export function ecraFinal({ final, progresso, sons, aoVoltar }: PedidoDoFinal): Ecra {
  const { id, nome, cor, objetivo } = final;
  let treino = new TreinoDeFinal(final, sortearPosicao(final));
  let tabuleiro: Tabuleiro;
  let pistaDada: Required<Pista> | null = null;
  /** Muda em cada jogada: as contas de uma posição que já passou não contam. */
  let tarefa = new AbortController();
  let saiu = false;

  const jogadas = el('p', { className: 'efeito' });
  const pista = el('div', { className: 'pista', hidden: true });
  const explicacao = el(
    'div',
    { className: 'pista' },
    el('p', {}, el('strong', {}, 'Como se faz')),
    el('ol', {}, ...final.comoSeFaz.map((frase) => el('li', {}, frase))),
    linhaDaFonte(final.fonte, final.fonteUrl),
  );
  const mesa = mesaSimples({
    titulo: nome,
    painel: [el('div', { className: 'faixa' }, jogadas), pista, explicacao],
    aoVoltar,
  });

  const novaTarefa = (): AbortSignal => {
    tarefa.abort();
    tarefa = new AbortController();
    return tarefa.signal;
  };

  function mostrar(): void {
    const { jogo, estado, tuas } = treino;
    tabuleiro.mostrar(jogo.vista(), estado === 'vez-do-utilizador' ? jogo.destinos : undefined);
    tabuleiro.mostrarPista(null);
    pista.hidden = true;
    pistaDada = null;
    jogadas.replaceChildren(tuas === 0 ? '' : `Jogadas tuas: ${tuas}`);
  }

  function comecar(): void {
    novaTarefa();
    treino = new TreinoDeFinal(final, sortearPosicao(final));
    mostrar();
    explicacao.hidden = false;
    mesa.dizer(PEDIDO[objetivo], 'normal', `Jogas de ${cor}, contra o motor.`);
    mostrarBotoes();
  }

  const mostrarBotoes = () =>
    treino.tuas === 0
      ? mesa.mostrarBotoes(['Como se faz', () => revelar(explicacao)], ['Pista', () => void pedirPista()])
      : mesa.mostrarBotoes(['Pista', () => void pedirPista()], ['Outra posição', comecar]);

  async function aoMover(de: string, para: string): Promise<void> {
    if (treino.estado !== 'vez-do-utilizador') return;
    let promocao: string | undefined;
    if (treino.jogo.promove(de, para)) {
      const escolhida = await tabuleiro.escolherPromocao();
      if (saiu) return;
      if (!escolhida) return mostrar();
      promocao = escolhida;
    }
    const lance = treino.jogar(de, para, promocao);
    if (lance) {
      sons.tocar(somDoLance(lance.san));
      // Com o jogo a andar, a explicação já só tapava o caminho.
      explicacao.hidden = true;
    }
    mostrar();
    if (lance) void responder(lance);
  }

  /** O motor vê se a tua jogada serve e, se servir, responde. */
  async function responder(tua: Lance): Promise<void> {
    if (treino.acabou) return acabou(tua);
    const sinal = novaTarefa();
    mesa.dizer('O motor está a pensar…');
    mesa.mostrarBotoes();
    try {
      const contas = motorDoBot.obter().analisar({ ...treino.jogo.percurso, ...CONTAS }, sinal);
      const [[melhor]] = await Promise.all([contas, esperar(ESPERA_DO_MOTOR_MS)]);
      if (sinal.aborted) return;
      treino.julgar(-melhor!.pontos);
      if (treino.acabou) return acabou(tua);
      const lance = treino.jogarMotor(melhor!.uci)!;
      sons.tocar(somDoLance(lance.san));
      mostrar();
      if (treino.acabou) return acabou(tua);
      mesa.dizer(`Ele jogou ${notacaoPortuguesa(lance.san)}. É a tua vez.`);
      mostrarBotoes();
    } catch {
      if (sinal.aborted) return;
      motorDoBot.reiniciar();
      mesa.dizer('O motor não conseguiu jogar.', 'desvio');
      mesa.mostrarBotoes(['Tentar outra vez', () => void responder(tua)]);
    }
  }

  function acabou(tua: Lance): void {
    mostrar();
    if (treino.estado === 'conseguiste') {
      sons.tocar('fim');
      if (!treino.comAjuda) progresso.baterRecorde(`final-${id}`, progresso.recorde(`final-${id}`) + 1);
      const nota = treino.comAjuda ? 'Desta vez tiveste ajuda. Tenta outra posição sem ela.' : `Em ${treino.tuas} jogadas, sem ajuda.`;
      mesa.dizer(treino.jogo.fim?.motivo === 'mate' ? 'Xeque-mate!' : 'Conseguiste!', 'fim', nota);
      return mesa.mostrarBotoes(['Outra posição', comecar]);
    }
    sons.tocar('erro');
    explicacao.hidden = false;
    mesa.dizer(DEIXASTE_FUGIR[objetivo], 'desvio', `${porqueFugiu()} A tua jogada foi ${notacaoPortuguesa(tua.san)}.`);
    mesa.mostrarBotoes(['Voltar atrás', voltarAtras], ['Outra posição', comecar]);
  }

  function porqueFugiu(): string {
    const { fim } = treino.jogo;
    if (fim?.motivo === 'afogado') return 'O rei ficou afogado: não está em xeque, mas não tem jogadas. É empate.';
    if (fim?.motivo === 'cinquenta-lances') return 'Passaram 50 jogadas: é empate.';
    if (fim?.motivo === 'repeticao') return 'A posição repetiu-se 3 vezes: é empate.';
    if (treino.podeRepetir) return 'A posição ia repetir-se 3 vezes, e isso é empate.';
    return objetivo === 'mate' ? 'Vais perder uma peça ou ele escapa.' : 'Vê outra vez como se faz, aqui em baixo.';
  }

  function voltarAtras(): void {
    treino.voltarAtras();
    mostrar();
    mesa.dizer('Tenta outra jogada.', 'normal', PEDIDO[objetivo]);
    mostrarBotoes();
  }

  /** 1.º toque: a ideia. 2.º toque: a jogada. */
  async function pedirPista(): Promise<void> {
    if (treino.estado !== 'vez-do-utilizador') return;
    treino.comAjuda = true;
    const sinal = novaTarefa();
    if (!pistaDada) {
      mesa.mostrarBotoes(['A pensar…', () => {}]);
      try {
        pistaDada = await pistaDoMotor(motorDoBot.obter(), treino.jogo, sinal);
      } catch {
        if (sinal.aborted) return;
        motorDoBot.reiniciar();
        mesa.dizer('Não consegui calcular uma pista.', 'desvio');
        return mostrarBotoes();
      }
      if (sinal.aborted) return;
      pista.replaceChildren(el('p', {}, pistaDada.ideia));
      revelar(pista);
      return mesa.mostrarBotoes(['Mostrar a jogada', () => void pedirPista()], ['Outra posição', comecar]);
    }
    const { san, uci } = pistaDada.jogada;
    tabuleiro.mostrarPista(uci);
    pista.replaceChildren(el('p', {}, `Joga ${notacaoPortuguesa(san)}.`));
    mesa.mostrarBotoes(['Outra posição', comecar]);
  }

  return {
    elemento: mesa.elemento,
    iniciar: () => {
      tabuleiro = new Tabuleiro(mesa.caixa, cor, { aoMover: (de, para) => void aoMover(de, para), aoDesenhar: () => {} });
      comecar();
    },
    fechar: () => {
      saiu = true;
      tarefa.abort();
      tabuleiro?.destruir();
    },
  };
}
