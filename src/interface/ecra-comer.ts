import {
  CapturasAoCalhas,
  explicarCaptura,
  pecasDaCaptura,
  POSICOES_POR_RONDA,
  QUANTO_VALEM,
  type Captura,
} from '../praticar/posso-comer.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { Jogo } from '../regras/jogo.ts';
import { comMaiuscula } from '../regras/nomes-das-pecas.ts';
import { el, revelar } from './dom.ts';
import { mesaSimples } from './mesa-simples.ts';
import { esperar } from './mesa.ts';
import type { Ecra } from './navegacao.ts';
import type { Sons } from './sons.ts';
import { Tabuleiro } from './tabuleiro.ts';

/** Entre cada captura da troca, para se perceber quem come o quê. */
const PASSO_DA_TROCA_MS = 650;

/** Fica fora do ecrã, para não repetir as posições se jogares várias vezes. */
const capturas = new CapturasAoCalhas();

export interface PedidoDeComer {
  progresso: Progresso;
  sons: Sons;
  aoVoltar(): void;
}

/** "Posso comer?": dez capturas, uma a uma. Dizes se a troca compensa, e depois vês a troca toda. */
export function ecraComer({ progresso, sons, aoVoltar }: PedidoDeComer): Ecra {
  let tabuleiro: Tabuleiro;
  let captura: Captura;
  let feitas = 0;
  let certas = 0;
  let saiu = false;
  /** A próxima já se vai procurando enquanto respondes a esta. */
  let proxima: Promise<Captura>;
  /** Muda sempre que o tabuleiro passa a mostrar outra coisa: a troca que estava a meio para. */
  let vez = 0;

  const pontos = el('p', { className: 'efeito' });
  const pista = el('div', { className: 'pista', hidden: true });
  const mesa = mesaSimples({
    titulo: 'Posso comer?',
    painel: [el('div', { className: 'faixa' }, pontos), pista],
    aoVoltar,
  });

  const procurar = () => {
    proxima = capturas.proxima(progresso.puzzles.nivel);
    proxima.catch(() => {}); // Trata-se quando for precisa.
  };

  function mostrarPontos(): void {
    const recorde = progresso.recorde('comer');
    pontos.replaceChildren(`Certas: ${certas} de ${feitas}`, el('small', {}, recorde > 0 ? `recorde: ${recorde} de ${POSICOES_POR_RONDA}` : ''));
  }

  async function seguinte(): Promise<void> {
    vez++;
    pista.hidden = true;
    mesa.mostrarBotoes();
    try {
      captura = await proxima;
    } catch {
      if (saiu) return;
      procurar();
      mesa.dizer('Não consegui abrir as posições.', 'desvio', 'Da primeira vez, é preciso internet.');
      return mesa.mostrarBotoes(['Tentar outra vez', () => void seguinte()]);
    }
    if (saiu) return;
    procurar();
    mostrarPontos();
    tabuleiro.virar(captura.cor);
    tabuleiro.mostrar(new Jogo(captura.fen).vista());
    tabuleiro.sinais({ pista: captura.uci });
    const { tua, dele } = pecasDaCaptura(captura);
    mesa.dizer(
      `Comes ${dele} com ${tua}?`,
      'normal',
      `${feitas + 1} de ${POSICOES_POR_RONDA}. Conta quem ataca essa casa e quem a defende. ${feitas === 0 ? QUANTO_VALEM : ''}`,
    );
    mesa.mostrarBotoes(['Sim, compensa', () => responder(true)], ['Não, perco', () => responder(false)]);
  }

  function responder(sim: boolean): void {
    const certo = sim === captura.compensa;
    feitas++;
    if (certo) certas++;
    mostrarPontos();
    sons.tocar(certo ? 'captura' : 'erro');
    const resposta = captura.compensa ? 'compensa' : 'não compensa';
    mesa.dizer(`${certo ? 'Certo' : 'Não é isso'}: ${resposta}.`, certo ? 'certo' : 'desvio');
    pista.replaceChildren(el('p', {}, comMaiuscula(explicarCaptura(captura))));
    revelar(pista);
    if (feitas < POSICOES_POR_RONDA) mesa.mostrarBotoes(['Seguinte', () => void seguinte()], ['Ver a troca', () => void verATroca()]);
    else mesa.mostrarBotoes(['Ver o resultado', acabou], ['Ver a troca', () => void verATroca()]);
    void verATroca();
  }

  /** As capturas todas nessa casa, uma a uma. */
  async function verATroca(): Promise<void> {
    const esta = ++vez;
    const jogo = new Jogo(captura.fen);
    tabuleiro.sinais({});
    tabuleiro.mostrar(jogo.vista());
    for (const uci of captura.troca) {
      await esperar(PASSO_DA_TROCA_MS);
      if (saiu || esta !== vez) return;
      jogo.jogarUci(uci);
      tabuleiro.mostrar(jogo.vista());
    }
  }

  function acabou(): void {
    vez++;
    const recorde = certas > 0 && progresso.baterRecorde('comer', certas);
    mostrarPontos();
    pista.hidden = true;
    sons.tocar('fim');
    mesa.dizer(
      `Acertaste ${certas} de ${POSICOES_POR_RONDA}.`,
      'fim',
      recorde ? 'É o teu novo recorde.' : 'Nas tuas partidas, faz esta conta antes de comeres.',
    );
    mesa.mostrarBotoes(['Outra vez', comecar]);
  }

  function comecar(): void {
    feitas = certas = 0;
    void seguinte();
  }

  return {
    elemento: mesa.elemento,
    iniciar: () => {
      tabuleiro = new Tabuleiro(mesa.caixa, 'brancas');
      procurar();
      mesa.dizer('A abrir…');
      comecar();
    },
    fechar: () => {
      saiu = true;
      tabuleiro?.destruir();
    },
  };
}
