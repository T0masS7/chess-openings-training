import { Bot } from '../bot/bot.ts';
import { nivelDoElo } from '../bot/niveis.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { FimDeJogo, Jogo } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import { ErrosDaPartida } from '../treino/erros-da-partida.ts';
import { Partida } from '../treino/partida.ts';
import { pistaDoMotor } from '../treino/pista-do-motor.ts';
import type { Teoria } from '../treino/teoria.ts';
import type { Pista } from '../treino/treino.ts';
import type { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { Avaliador } from '../vantagem/avaliador.ts';
import type { OQueSeSegue } from './ecra-treino.ts';
import { escolhaDeElo } from './escolha-de-elo.ts';
import { botao, esperar, mesaDeJogo } from './mesa.ts';
import { motorDaVantagem, motorDoBot } from './motor-da-app.ts';
import type { Ecra } from './navegacao.ts';
import type { Preferencias } from './preferencias.ts';
import type { Sons } from './sons.ts';

const ESPERA_DO_BOT_MS = 450;

const EMPATES: Record<Exclude<FimDeJogo['motivo'], 'mate'>, string> = {
  afogado: 'Empate por afogamento: não há jogadas legais.',
  material: 'Empate: não há peças que cheguem para dar mate.',
  repeticao: 'Empate por repetição de posição.',
  'cinquenta-lances': 'Empate: 50 lances sem capturas nem peões.',
};

export interface PedidoDaPartida {
  /** A posição de onde se começa, com as jogadas já feitas. */
  jogo: Jogo;
  teoria: Teoria;
  avaliacoes?: Avaliacoes;
  progresso: Progresso;
  preferencias: Preferencias;
  sons: Sons;
  seguinte: OQueSeSegue;
  aoVoltar(): void;
}

/** Jogar contra o bot, a partir de uma posição qualquer. */
export function ecraPartida({
  jogo,
  teoria,
  avaliacoes,
  progresso,
  preferencias,
  sons,
  seguinte,
  aoVoltar,
}: PedidoDaPartida): Ecra {
  const partida = new Partida(jogo, teoria.cor);
  const erros = new ErrosDaPartida(progresso);
  let pistaDada: Required<Pista> | null = null;
  let saiu = false;

  const mesa = mesaDeJogo({
    teoria,
    preferencias,
    sons,
    avaliacoes,
    agora: () => ({ jogo, podeMover: partida.estado === 'vez-do-utilizador', acabou: partida.estado === 'acabou' }),
    aoAvaliar: (minhas) => erros.guardar(jogo, minhas),
    aoMover: (de, para, promocao) => {
      mesa.novaTarefa();
      const lance = partida.jogar(de, para, promocao);
      if (!lance) return atualizar();
      mesa.soar(lance);
      avancar('É a tua vez.');
    },
    aoVoltar,
  });
  const avaliador = new Avaliador(motorDaVantagem.obter, mesa.avaliacoes);

  const nivel = escolhaDeElo(progresso);
  const botaoTentar = botao('Tentar outra vez', () => void jogaOBot(), 'principal');
  const botaoSeguinte = botao(seguinte.nome, seguinte.abrir);
  const botaoPista = botao('Pista', () => void mostrarPista());
  const elemento = mesa.montar({
    depoisDasJogadas: [nivel],
    botoes: [botaoTentar, botaoPista, mesa.botaoDesenhar, botaoSeguinte],
  });

  function atualizar(): void {
    const { estado } = partida;
    const acabou = estado === 'acabou';
    mesa.atualizar();
    mesa.chamar(teoria.nome(jogo));
    botaoPista.hidden = acabou;
    botaoPista.disabled = estado !== 'vez-do-utilizador';
    botaoPista.textContent = 'Pista';
    botaoTentar.hidden = true;
    botaoSeguinte.classList.toggle('principal', acabou);
    nivel.hidden = acabou;
  }

  function avancar(textoDaVez: string): void {
    pistaDada = null;
    mesa.limparPista();
    atualizar();
    avaliar();
    if (partida.estado === 'vez-do-bot') void jogaOBot();
    else if (partida.estado === 'vez-do-utilizador') mesa.dizer(textoDaVez);
    else mostrarFim(partida.fim!);
  }

  /** Só aqui: as posições das linhas já vêm avaliadas. */
  function avaliar(): void {
    if (jogo.fim) return;
    const { chave } = jogo;
    const contasFeitas = () => {
      erros.confirmar(chave);
      if (!saiu) mesa.mostrarVantagem();
    };
    avaliador.avaliar(jogo, () => !saiu && mesa.mostrarVantagem()).then(contasFeitas, () => {
      // Sem avaliação joga-se na mesma: só a barra e o efeito é que ficam por mostrar.
      if (!saiu) motorDaVantagem.reiniciar();
    });
  }

  async function jogaOBot(): Promise<void> {
    const sinal = mesa.novaTarefa();
    atualizar();
    mesa.dizer('O bot está a pensar…');
    try {
      const pensar = new Bot(motorDoBot.obter()).pensar(jogo, nivelDoElo(progresso.elo), sinal);
      const [uci] = await Promise.all([pensar, esperar(ESPERA_DO_BOT_MS)]);
      if (sinal.aborted) return;
      const lance = partida.jogarBot(uci)!;
      mesa.soar(lance);
      avancar(`O bot jogou ${notacaoPortuguesa(lance.san)}. É a tua vez.`);
    } catch {
      if (sinal.aborted) return;
      motorDoBot.reiniciar();
      mesa.dizer('O bot não conseguiu jogar.', 'desvio');
      botaoTentar.hidden = false;
    }
  }

  function mostrarFim({ motivo, vencedor }: FimDeJogo): void {
    if (vencedor) sons.tocar(vencedor === partida.cor ? 'fim' : 'erro');
    const nota = erros.quantos > 0 ? 'Guardei os teus erros. Estão em Praticar, "Os meus erros".' : '';
    if (motivo !== 'mate') mesa.dizer(EMPATES[motivo], 'fim', nota);
    else if (vencedor === partida.cor) mesa.dizer('Xeque-mate! Ganhaste.', 'fim', nota);
    else mesa.dizer('Xeque-mate. Desta vez ganhou o bot.', 'desvio', nota);
  }

  /** 1.º clique: a ideia. 2.º clique: a jogada. */
  async function mostrarPista(): Promise<void> {
    if (pistaDada) {
      mesa.mostrarPista(pistaDada.ideia, pistaDada.jogada);
      botaoPista.disabled = true;
      return;
    }
    const sinal = mesa.novaTarefa();
    botaoPista.disabled = true;
    try {
      pistaDada = await pistaDoMotor(motorDoBot.obter(), jogo, sinal);
    } catch {
      if (sinal.aborted) return;
      motorDoBot.reiniciar();
      mesa.dizer('Não consegui calcular uma pista.', 'desvio');
    }
    botaoPista.disabled = false;
    if (!pistaDada) return;
    mesa.mostrarPista(pistaDada.ideia);
    botaoPista.textContent = 'Mostrar a jogada';
  }

  return {
    elemento,
    iniciar: () => {
      mesa.iniciar();
      avancar('A partida continua. É a tua vez.');
    },
    fechar: () => {
      if (!mesa.fechar()) return;
      saiu = true;
      motorDaVantagem.reiniciar(); // Só faz falta durante as partidas: fora delas gastava memória.
    },
  };
}
