import type { Peca, Lance } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import { Exercicio, type PosicaoPorResolver } from '../treino/exercicio.ts';
import { julgarJogada, type Juizo } from '../treino/juiz.ts';
import { pistaDoMotor } from '../treino/pista-do-motor.ts';
import { classeDe, NOMES_DAS_CLASSES, type Classe } from '../vantagem/classe.ts';
import { eBoa, eErro } from '../vantagem/efeito.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { barraDeBotoes, el, revelar } from './dom.ts';
import { etiquetaDoEfeito } from './efeitos.ts';
import { ligarTeclado } from './lista-jogadas.ts';
import { esperar } from './mesa.ts';
import { motorDoBot } from './motor-da-app.ts';
import { comoDeslizar } from './movimento.ts';
import type { Ecra } from './navegacao.ts';
import { painelPorque } from './painel-porque.ts';
import { faixaDoPasso, type Passo } from './passo.ts';
import { somDoLance, type Sons } from './sons.ts';
import { Tabuleiro } from './tabuleiro.ts';

const ANTES_DA_JOGADA_DELE_MS = 700;

/** Uma posição para resolver: vale qualquer jogada boa. No fim, explica-se a má jogada. */
export interface Desafio extends PosicaoPorResolver {
  pergunta: string;
  nota: string;
  classe: Classe;
  /** Põe o sinal na má jogada enquanto pensas. Sem isto, só a vês no fim. */
  comSinal?: boolean;
  /** Antes de tentares, vês a má jogada e o que lhe acontece. */
  aviso?: { texto: string; nota: string };
  /** O que dizer se fizeres a má jogada. */
  seCaires: string;
  /** A má jogada nunca se aceita, mesmo que o motor a ache só um bocadinho pior: é a armadilha. */
  nuncaAceita?: boolean;
  /** O que já se sabe do que vem a seguir, em UCI. O que faltar, pede-se ao motor. */
  castigo?: readonly string[];
  melhor?: readonly string[];
  /** A peça que ele comeu na jogada anterior, ou null se não comeu nada. */
  trocada?: Peca | null;
  /** Mais uma frase, na explicação do fim. */
  noFim?: string;
  /** O que se explica no fim é a jogada dele, em `antes`: foi ele que errou, e o castigo é teu. */
  explicaADele?: boolean;
}

export interface PedidoDasPosicoes<D extends Desafio> {
  titulo: string;
  desafios: readonly D[];
  /** Uma jogada que se aceita sempre, por estar no repertório. */
  aceita(chave: string, uci: string): boolean;
  sons: Sons;
  /** Só quando faz parte do treino de hoje. */
  passo?: Passo | undefined;
  /** Acertaste à primeira, ou precisaste de ajuda. Devolve a frase a mostrar. */
  aoResponder?(desafio: D, aPrimeira: boolean): string;
  /** Esta posição está estragada e não se consegue abrir. */
  aoEstragado?(desafio: D): void;
  aoVoltar(): void;
  /** Já não há mais posições. */
  aoAcabar(certos: number): void;
}

/** O ecrã de todas as posições soltas: os teus erros, castigar os dele, escapar de uma armadilha e os perigos. */
export function ecraPosicoes<D extends Desafio>({
  titulo: nome,
  desafios,
  aceita,
  sons,
  passo,
  aoResponder,
  aoEstragado,
  aoVoltar,
  aoAcabar,
}: PedidoDasPosicoes<D>): Ecra {
  const porVer = [...desafios];
  const total = desafios.length;
  let vistos = 0;
  let certos = 0;
  let exercicio: Exercicio<D>;
  let tabuleiro: Tabuleiro;
  let largarTeclado: (() => void) | undefined;
  let saiu = false;
  /** Cancela as contas do motor quando a situação muda. */
  let tarefa = new AbortController();

  const caixa = el('div', { className: 'tabuleiro' });
  const mensagem = el('p', { className: 'mensagem' });
  mensagem.setAttribute('role', 'status');
  const efeito = el('p', { className: 'efeito' });
  const pista = el('div', { className: 'pista', hidden: true });
  const titulo = el('h1', {});

  const botao = (texto: string, onclick: () => void, className = '') =>
    el('button', { type: 'button', className, onclick }, texto);
  const botaoAgoraTu = botao('Agora tu', perguntar, 'principal');
  const botaoTentar = botao('Tentar outra vez', repetir, 'principal');
  const botaoPista = botao('Pista', () => void mostrarPista());
  const botaoMostrar = botao('Mostrar', mostrarSolucao);
  const botaoSeguinte = botao('Seguinte', seguinte, 'principal');
  const botoes = [botaoAgoraTu, botaoTentar, botaoPista, botaoMostrar, botaoSeguinte];
  const mostrarBotoes = (...quais: HTMLButtonElement[]) => botoes.forEach((b) => (b.hidden = !quais.includes(b)));
  const porque = painelPorque({
    motor: motorDoBot,
    demonstrar({ vista, sinais }) {
      if (saiu) return;
      tabuleiro.mostrar(vista);
      tabuleiro.sinais(sinais);
      caixa.scrollIntoView({ block: 'start', behavior: comoDeslizar() });
    },
  });

  const elemento = el(
    'main',
    { className: 'treino' },
    el('header', {}, botaoVoltar(aoVoltar), titulo, el('span', { className: 'redondo' })),
    el('div', { className: 'mensagens' }, passo && faixaDoPasso(passo), mensagem),
    el('div', { className: 'mesa' }, caixa),
    el('div', { className: 'painel' }, el('div', { className: 'faixa' }, efeito), porque.elemento, pista),
    el('div', { className: 'barra' }, barraDeBotoes(...botoes)),
  );

  function novaTarefa(): AbortSignal {
    tarefa.abort();
    tarefa = new AbortController();
    return tarefa.signal;
  }

  function dizer(texto: string, tom = '', nota = ''): void {
    mensagem.className = `mensagem ${tom}`;
    mensagem.replaceChildren(el('span', {}, texto), nota && el('small', {}, nota));
  }

  function mostrarPosicao(): void {
    const { jogo, tentativa } = exercicio;
    tabuleiro.mostrar(jogo.vista(), tentativa ? undefined : jogo.destinos);
  }

  /** Abre a próxima posição. As que estiverem estragadas saem da lista sem incomodar. */
  function abrirProxima(): boolean {
    for (let desafio = porVer.shift(); desafio; desafio = porVer.shift()) {
      vistos++;
      const novo = Exercicio.abrir(desafio);
      if (novo) {
        exercicio = novo;
        return true;
      }
      aoEstragado?.(desafio);
    }
    return false;
  }

  function comecar(): void {
    efeito.replaceChildren();
    titulo.textContent = passo || total === 1 ? nome : `${nome} (${vistos} de ${total})`;
    tabuleiro.virar(exercicio.cor);
    limparPista();
    const { aviso, jogada, antes } = exercicio.erro;
    if (antes) return void verAJogadaDele();
    if (!aviso || !jogada) return perguntar();
    dizer(aviso.texto, 'desvio', aviso.nota);
    mostrarBotoes(botaoAgoraTu);
    // Sem "melhor": isso é o que vais procurar.
    explicar(false);
  }

  /** Primeiro a posição de antes, e só depois a jogada dele: assim vês o que mudou. */
  async function verAJogadaDele(): Promise<void> {
    const sinal = novaTarefa();
    porque.fechar();
    tabuleiro.sinais({});
    tabuleiro.mostrar(exercicio.jogo.vista(exercicio.dadas - 1));
    dizer('Vê a jogada dele.');
    mostrarBotoes();
    await esperar(ANTES_DA_JOGADA_DELE_MS);
    if (!sinal.aborted) perguntar();
  }

  function perguntar(): void {
    novaTarefa();
    porque.fechar();
    mostrarPosicao();
    const { pergunta, nota, comSinal, classe } = exercicio.erro;
    dizer(pergunta, '', nota);
    // Só o sinal da má jogada: a resposta fica para depois.
    const { errada } = exercicio;
    tabuleiro.sinais(comSinal && errada ? { icone: { casa: errada.para, classe } } : {});
    botaoPista.disabled = false;
    mostrarBotoes(botaoPista, botaoMostrar);
  }

  function limparPista(): void {
    pista.hidden = true;
    pista.replaceChildren();
  }

  function repetir(): void {
    exercicio.repetir();
    efeito.replaceChildren();
    perguntar();
  }

  function seguinte(): void {
    if (passo) return passo.seguinte();
    if (abrirProxima()) return comecar();
    aoAcabar(certos);
  }

  async function aoMover(de: string, para: string): Promise<void> {
    if (saiu) return;
    let promocao: string | undefined;
    if (exercicio.jogo.promove(de, para)) {
      const escolhida = await tabuleiro.escolherPromocao();
      if (!escolhida) return mostrarPosicao();
      promocao = escolhida;
    }
    const lance = exercicio.tentar(de, para, promocao);
    if (!lance) return mostrarPosicao();
    sons.tocar(somDoLance(lance.san));
    tabuleiro.sinais({});
    mostrarPosicao();
    await avaliar(lance);
  }

  async function avaliar(lance: Lance): Promise<void> {
    const sinal = novaTarefa();
    const { fen } = exercicio.erro;
    mostrarBotoes();
    dizer(`${notacaoPortuguesa(lance.san)}…`, '', 'A ver se a jogada é boa.');
    try {
      const juizo = await julgarJogada(motorDoBot.obter(), fen, lance.uci, sinal);
      const conhecida = aceita(fen.split(' ').slice(0, 4).join(' '), lance.uci);
      // As jogadas do repertório valem sempre, mesmo que o motor prefira outra por pouco.
      if (conhecida && !eBoa(juizo.efeito)) juizo.efeito = 'boa';
      if (exercicio.erro.nuncaAceita && lance.uci === exercicio.errada?.uci && !eErro(juizo.efeito)) juizo.efeito = 'imprecisa';
      const daqui = classeDe(juizo.efeito, lance.uci, undefined, conhecida && !eErro(juizo.efeito));
      efeito.replaceChildren(...etiquetaDoEfeito({ lance, classe: daqui, antes: juizo.antes, depois: juizo.depois }));
      tabuleiro.sinais({ icone: { casa: lance.para, classe: daqui } });
      if (eErro(juizo.efeito)) falhaste(lance, juizo);
      else acertaste(lance, juizo);
    } catch {
      if (sinal.aborted) return;
      motorDoBot.reiniciar();
      dizer('Não consegui avaliar a jogada.', 'desvio', 'Não conta como erro.');
      mostrarBotoes(botaoTentar, botaoSeguinte);
    }
  }

  function falhaste(lance: Lance, { efeito: qual, resposta }: Juizo): void {
    precisouDeAjuda();
    sons.tocar('erro');
    const { seCaires } = exercicio.erro;
    dizer(
      lance.uci === exercicio.errada?.uci ? seCaires : `${NOMES_DAS_CLASSES[qual][0]}: ainda não é ${notacaoPortuguesa(lance.san)}.`,
      'desvio',
      resposta ? `O adversário pode responder ${notacaoPortuguesa(resposta)}.` : 'Tenta outra vez.',
    );
    mostrarBotoes(botaoTentar, botaoMostrar);
  }

  /** Falhar, pedir uma pista ou ver a resposta. Só conta da primeira vez. */
  function precisouDeAjuda(): void {
    if (!exercicio.aPrimeira) return;
    exercicio.aPrimeira = false;
    aoResponder?.(exercicio.erro, false);
  }

  /** Desistir desta: vês a resposta, e conta como ajuda. */
  function mostrarSolucao(): void {
    precisouDeAjuda();
    exercicio.repetir();
    dizer('Aqui está a resposta.', '', aoResponder ? 'Conta como ajuda. Volta a aparecer amanhã, para tentares sozinho.' : '');
    efeito.replaceChildren();
    resolvido();
  }

  function acertaste(lance: Lance, { efeito: qual }: Juizo): void {
    let nota = aoResponder ? 'Volta a aparecer amanhã, para tentares sem ajuda.' : '';
    if (exercicio.aPrimeira) {
      certos++;
      nota = aoResponder?.(exercicio.erro, true) ?? '';
    }
    sons.tocar('fim');
    const jogada = notacaoPortuguesa(lance.san);
    // Numa partida já decidida, perder muito não é um erro. Mas também não é uma boa jogada.
    dizer(qual === 'neutra' ? `${jogada} serve: não muda quem está a ganhar.` : `Isso mesmo! ${jogada} é uma boa jogada.`, 'certo', nota);
    resolvido();
  }

  /** A posição está vista: mostra o que havia de mal na má jogada, e o que era melhor. */
  function resolvido(): void {
    limparPista();
    botaoSeguinte.textContent = passo?.ultimo || (!passo && porVer.length === 0) ? 'Acabar' : 'Seguinte';
    mostrarBotoes(botaoSeguinte);
    explicar(true);
  }

  function explicar(comMelhor: boolean): void {
    const { fen, jogada, classe, castigo = [], melhor = [], trocada, noFim, antes, explicaADele } = exercicio.erro;
    const nota = comMelhor ? noFim : undefined;
    if (explicaADele && antes) {
      return void porque.abrir({ ...antes, classe, castigo, nota, dele: true }, novaTarefa());
    }
    if (!jogada) return;
    void porque.abrir({ fen, jogada, classe, castigo, trocada, nota, ...(comMelhor && { melhor }) }, novaTarefa());
  }

  /** Só a ideia. A jogada vê-se em "Mostrar". */
  async function mostrarPista(): Promise<void> {
    const sinal = novaTarefa();
    botaoPista.disabled = true;
    try {
      const { ideia } = await pistaDoMotor(motorDoBot.obter(), exercicio.jogo, sinal);
      precisouDeAjuda();
      pista.replaceChildren(el('p', {}, ideia));
      revelar(pista);
    } catch {
      if (sinal.aborted) return;
      motorDoBot.reiniciar();
      botaoPista.disabled = false;
      dizer('Não consegui calcular uma pista.', 'desvio');
    }
  }

  return {
    elemento,
    iniciar: () => {
      if (!abrirProxima()) return seguinte();
      tabuleiro = new Tabuleiro(caixa, exercicio.cor, {
        aoMover: (de, para) => void aoMover(de, para),
        aoDesenhar: () => {},
      });
      largarTeclado = ligarTeclado({ andar: (passo) => void porque.andar(passo) });
      motorDoBot.obter(); // Começa já a carregar, para a primeira resposta ser rápida.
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
