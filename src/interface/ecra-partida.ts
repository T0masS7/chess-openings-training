import { Bot } from '../bot/bot.ts';
import { nivelDoElo } from '../bot/niveis.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { avisoPara } from '../praticar/treinador.ts';
import type { FimDeJogo, Jogo, Lance } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import { ErrosDaPartida } from '../treino/erros-da-partida.ts';
import { Partida } from '../treino/partida.ts';
import { pistaDoMotor } from '../treino/pista-do-motor.ts';
import type { Teoria } from '../treino/teoria.ts';
import type { Pista } from '../treino/treino.ts';
import type { Avaliacoes, Avaliada } from '../vantagem/avaliacoes.ts';
import { Avaliador } from '../vantagem/avaliador.ts';
import { eBoa, type JogadaAvaliada } from '../vantagem/efeito.ts';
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

/** Quando estás a ganhar e a tua jogada empata. */
const EMPATA: Partial<Record<FimDeJogo['motivo'], string>> = {
  afogado: 'O rei dele não está em xeque, mas fica sem jogadas. Chama-se afogar o rei, e a partida acaba empatada.',
  repeticao: 'A posição repete-se 3 vezes, e a partida acaba empatada.',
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
  /** Avisa-te antes de uma asneira grave, e deixa-te mudar de jogada. */
  comTreinador?: boolean;
  /** A primeira mensagem, se fores tu a jogar. */
  comeco?: string;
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
  comTreinador = false,
  comeco = 'A partida continua. É a tua vez.',
  aoVoltar,
}: PedidoDaPartida): Ecra {
  const partida = new Partida(jogo, teoria.cor);
  const erros = new ErrosDaPartida(progresso);
  let pistaDada: Required<Pista> | null = null;
  let saiu = false;
  /** As contas da posição em que estás a pensar. Null se o motor falhou. */
  let antesDeJogares: Promise<Avaliada | null> = Promise.resolve(null);
  /** Quantas vezes o treinador avisou, e em quantas mudaste de jogada. */
  const avisos = { dados: 0, ouvidos: 0 };
  /** A jogada está no tabuleiro, mas ainda a podes mudar: não conta para nada. */
  let porDecidir = false;
  /** As tuas jogadas já avaliadas, e a posição que está à vista. */
  let feitas: readonly JogadaAvaliada[] = [];
  let aVer = 0;

  const mesa = mesaDeJogo({
    teoria,
    preferencias,
    sons,
    avaliacoes,
    agora: () => ({ jogo, podeMover: partida.estado === 'vez-do-utilizador', acabou: acabou() }),
    aoAvaliar: (minhas) => {
      feitas = minhas;
      if (!porDecidir) erros.guardar(jogo, minhas);
    },
    aoMover: (de, para, promocao) => {
      const sinal = mesa.novaTarefa();
      const { chave } = jogo;
      const lance = partida.jogar(de, para, promocao);
      if (!lance) return atualizar();
      mesa.soar(lance);
      if (comTreinador && !jogo.fim?.vencedor && !teoria.doRepertorio(chave, lance.uci)) void verAntesDeJogar(lance, sinal);
      else avancar('É a tua vez.');
    },
    aoVoltar,
    aoVer: (n) => {
      aVer = n;
      botaoPorque.hidden = !porDecidir && !(acabou() && erroEm(n));
    },
    porque: { motor: motorDoBot.obter },
  });
  const avaliador = new Avaliador(motorDaVantagem.obter, mesa.avaliacoes);

  const nivel = escolhaDeElo(progresso);
  const botaoTentar = botao('Tentar outra vez', () => void jogaOBot(), 'principal');
  const botaoSeguinte = botao(seguinte.nome, seguinte.abrir);
  const botaoPista = botao('Pista', () => void mostrarPista());
  const botaoMudar = botao('Mudar de jogada', mudarDeJogada, 'principal');
  const botaoPorque = botao('Mostrar', () => {});
  const botaoAssim = botao('Jogar assim', () => avancar('É a tua vez.'));
  const doTreinador = [botaoMudar, botaoPorque, botaoAssim];
  const elemento = mesa.montar({
    depoisDasJogadas: [nivel],
    botoes: [...doTreinador, botaoTentar, botaoPista, mesa.botaoDesenhar, botaoSeguinte],
  });

  const acabou = () => partida.estado === 'acabou' && !porDecidir;

  function atualizar(): void {
    mesa.atualizar();
    mesa.chamar(teoria.nome(jogo));
    botaoPista.disabled = partida.estado !== 'vez-do-utilizador';
    botaoPista.textContent = 'Pista';
    botaoTentar.hidden = true;
    for (const b of doTreinador) b.hidden = true;
    for (const b of [botaoPista, mesa.botaoDesenhar, botaoSeguinte]) b.hidden = b === botaoPista && acabou();
    botaoSeguinte.classList.toggle('principal', acabou());
    nivel.hidden = acabou();
  }

  function avancar(textoDaVez: string): void {
    pistaDada = null;
    porDecidir = false;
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
    const contas = avaliador.avaliar(jogo, () => !saiu && mesa.mostrarVantagem());
    antesDeJogares = contas.catch(() => null);
    contas.then(contasFeitas, () => {
      // Sem avaliação joga-se na mesma: só a barra e o efeito é que ficam por mostrar.
      if (!saiu) motorDaVantagem.reiniciar();
    });
  }

  // ---------- O treinador ----------

  /** A jogada já está no tabuleiro, mas só vale depois de se ver se não é uma asneira. */
  async function verAntesDeJogar(lance: Lance, sinal: AbortSignal): Promise<void> {
    porDecidir = true;
    mesa.limparPista();
    atualizar();
    mesa.dizer(`${notacaoPortuguesa(lance.san)}…`, 'normal', 'O treinador está a ver a tua jogada.');
    // Um empate não precisa de contas.
    const contas = jogo.fim ? null : avaliador.avaliar(jogo).catch(() => null);
    const [antes, depois] = await Promise.all([antesDeJogares, contas]);
    if (sinal.aborted) return;
    if (!avisoPara(jogo, lance, antes, depois, partida.cor)) return avancar('É a tua vez.');
    avisos.dados++;
    mesa.mostrarVantagem();
    sons.tocar('erro');
    mesa.dizer(
      `Espera! Olha bem para ${notacaoPortuguesa(lance.san)}.`,
      'desvio',
      'O que pode o adversário fazer a seguir? Ainda podes mudar.',
    );
    for (const b of [botaoPista, mesa.botaoDesenhar, botaoSeguinte]) b.hidden = true;
    for (const b of doTreinador) b.hidden = false;
    botaoPorque.disabled = false;
    botaoPorque.textContent = 'Mostrar';
    botaoPorque.onclick = () => {
      botaoPorque.disabled = true;
      explicarOAviso(antes, depois);
    };
  }

  /** A resposta que castiga a jogada, e o que era melhor. */
  function explicarOAviso(antes: Avaliada | null, depois: Avaliada | null): void {
    if (jogo.fim) return mesa.mostrarPista(EMPATA[jogo.fim.motivo] ?? 'A partida acaba empatada, e tu estás a ganhar.');
    explicar(jogo.historico.length, antes?.melhor, depois?.melhor);
  }

  /** A jogada `n` era tua e foi um erro. */
  const erroEm = (n: number): JogadaAvaliada | undefined => feitas.find((m) => m.n === n && !eBoa(m.efeito));

  function explicar(n: number, melhor: string | undefined, castigo: string | undefined): void {
    const lance = jogo.historico[n - 1]!;
    void mesa.porque!.abrir(
      {
        fen: jogo.vista(n - 1).fen,
        jogada: lance.uci,
        classe: feitas.find((m) => m.n === n)?.efeito,
        melhor: melhor ? [melhor] : [],
        castigo: castigo ? [castigo] : [],
      },
      mesa.novaTarefa(),
    );
  }

  function mudarDeJogada(): void {
    avisos.ouvidos++;
    porDecidir = false;
    jogo.desfazer();
    pistaDada = null;
    mesa.limparPista();
    atualizar();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    mesa.dizer('Boa decisão. Escolhe outra jogada.', 'normal', 'Vê primeiro que peças tuas podem ser comidas.');
  }

  const oQueAvisou = (): string =>
    avisos.dados > 0
      ? `O treinador avisou-te ${avisos.dados === 1 ? '1 vez' : `${avisos.dados} vezes`} e mudaste ${avisos.ouvidos}. `
      : '';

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
    botaoPorque.textContent = 'Porquê?';
    botaoPorque.disabled = false;
    botaoPorque.onclick = () => {
      const [antes, depois] = [aVer - 1, aVer].map((n) => mesa.avaliacoes.ler(jogo.chaves[n]!)?.melhor);
      explicar(aVer, antes, depois);
    };
    if (vencedor) sons.tocar(vencedor === partida.cor ? 'fim' : 'erro');
    const nota = oQueAvisou() + (erros.quantos > 0 ? 'Guardei os teus erros. Estão em Praticar, "Os meus erros".' : '');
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
      avancar(comeco);
    },
    fechar: () => {
      if (!mesa.fechar()) return;
      saiu = true;
      motorDaVantagem.reiniciar(); // Só faz falta durante as partidas: fora delas gastava memória.
    },
  };
}
