import type { ErroGuardado } from '../progresso/erros.ts';
import { aprendido } from '../progresso/erros.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { Lance } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import { Exercicio } from '../treino/exercicio.ts';
import { julgarJogada, type Juizo } from '../treino/juiz.ts';
import { pistaDoMotor } from '../treino/pista-do-motor.ts';
import { classeDe } from '../vantagem/classe.ts';
import { eBoa } from '../vantagem/efeito.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { barraDeBotoes, el, revelar } from './dom.ts';
import { etiquetaDoEfeito, NOMES_DOS_EFEITOS } from './efeitos.ts';
import { motorDoBot } from './motor-da-app.ts';
import type { Ecra } from './navegacao.ts';
import { ligarTeclado } from './lista-jogadas.ts';
import { painelPorque } from './painel-porque.ts';
import { faixaDoPasso, type Passo } from './passo.ts';
import { somDoLance, type Sons } from './sons.ts';
import { Tabuleiro } from './tabuleiro.ts';

export interface PedidoDosErros {
  /** As posições a rever, pela ordem em que aparecem. */
  erros: readonly ErroGuardado[];
  repertorios: ReadonlyMap<string, Repertorio>;
  progresso: Progresso;
  sons: Sons;
  /** Só quando faz parte do treino de hoje. */
  passo?: Passo | undefined;
  aoVoltar(): void;
  /** Já não há mais posições. Recebe o resultado, para mostrar no início. */
  aoAcabar(resultado: string): void;
}

/** "Encontra melhor": volta às posições das partidas em que erraste. */
export function ecraErros({ erros, repertorios, progresso, sons, passo, aoVoltar, aoAcabar }: PedidoDosErros): Ecra {
  const porVer = [...erros];
  const total = erros.length;
  let vistos = 0;
  let certos = 0;
  let exercicio: Exercicio;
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
  const botaoTentar = botao('Tentar outra vez', repetir, 'principal');
  const botaoPista = botao('Pista', () => void mostrarPista());
  const botaoMostrar = botao('Mostrar', mostrarSolucao);
  const botaoSeguinte = botao('Seguinte', seguinte, 'principal');
  const porque = painelPorque({
    motor: motorDoBot.obter,
    demonstrar({ vista, sinais }) {
      if (saiu) return;
      tabuleiro.mostrar(vista);
      tabuleiro.sinais(sinais);
      caixa.scrollIntoView({ block: 'start', behavior: 'smooth' });
    },
  });

  const elemento = el(
    'main',
    { className: 'treino' },
    el('header', {}, botaoVoltar(aoVoltar), titulo, el('span', { className: 'redondo' })),
    el('div', { className: 'mensagens' }, passo && faixaDoPasso(passo), mensagem),
    el('div', { className: 'mesa' }, caixa),
    el('div', { className: 'painel' }, el('div', { className: 'faixa' }, efeito), porque.elemento, pista),
    el('div', { className: 'barra' }, barraDeBotoes(botaoTentar, botaoPista, botaoMostrar, botaoSeguinte)),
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
    for (let erro = porVer.shift(); erro; erro = porVer.shift()) {
      vistos++;
      const novo = Exercicio.abrir(erro);
      if (novo) {
        exercicio = novo;
        return true;
      }
      progresso.esquecerErro(erro);
    }
    return false;
  }

  function comecar(): void {
    novaTarefa();
    porque.fechar();
    limparPista();
    efeito.replaceChildren();
    titulo.textContent = passo || total === 1 ? 'Encontra melhor' : `Encontra melhor (${vistos} de ${total})`;
    tabuleiro.virar(exercicio.cor);
    perguntar();
  }

  function perguntar(): void {
    mostrarPosicao();
    dizer(
      `Numa partida jogaste ${notacaoPortuguesa(exercicio.errada.san)}. Encontra melhor.`,
      '',
      `${exercicio.erro.oportunidade ? 'Ele tinha errado aqui: aproveita. ' : ''}Jogas de ${exercicio.cor}. Vale qualquer jogada boa.`,
    );
    // Só o sinal da jogada da partida: a resposta fica para depois.
    tabuleiro.sinais({ icone: { casa: exercicio.errada.para, classe: exercicio.erro.oportunidade ? 'oportunidade' : 'erro' } });
    botaoTentar.hidden = true;
    botaoSeguinte.hidden = true;
    botaoMostrar.hidden = false;
    botaoPista.hidden = false;
    botaoPista.disabled = false;
  }

  function limparPista(): void {
    pista.hidden = true;
    pista.replaceChildren();
  }

  function repetir(): void {
    novaTarefa();
    exercicio.repetir();
    efeito.replaceChildren();
    perguntar();
  }

  function seguinte(): void {
    if (passo) return passo.seguinte();
    if (abrirProxima()) return comecar();
    const { aprendidos, total: guardados } = progresso.errosGuardados;
    aoAcabar(`Reviste ${total === 1 ? '1 erro' : `${total} erros`} e acertaste ${certos} à primeira. Já aprendeste ${aprendidos} de ${guardados}.`);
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
    const { erro } = exercicio;
    botaoPista.hidden = true;
    botaoMostrar.hidden = true;
    dizer(`${notacaoPortuguesa(lance.san)}…`, '', 'A ver se a jogada é boa.');
    try {
      const juizo = await julgarJogada(motorDoBot.obter(), erro.fen, lance.uci, sinal);
      const chave = erro.fen.split(' ').slice(0, 4).join(' ');
      const conhecida = [...repertorios.values()].some((r) => r.julgar(chave, lance.uci) === 'na-linha');
      // As jogadas do repertório valem sempre, mesmo que o motor prefira outra por pouco.
      if (conhecida && !eBoa(juizo.efeito)) juizo.efeito = 'boa';
      efeito.replaceChildren(...etiquetaDoEfeito({ n: 1, lance, ...juizo }));
      tabuleiro.sinais({ icone: { casa: lance.para, classe: classeDe(juizo.efeito, lance.uci, undefined, conhecida) } });
      if (eBoa(juizo.efeito)) acertaste(lance);
      else falhaste(lance, juizo);
    } catch {
      if (sinal.aborted) return;
      motorDoBot.reiniciar();
      dizer('Não consegui avaliar a jogada.', 'desvio', 'Não conta como erro.');
      botaoTentar.hidden = false;
      botaoSeguinte.hidden = false;
    }
  }

  function falhaste(lance: Lance, { efeito: qual, resposta }: Juizo): void {
    precisouDeAjuda();
    sons.tocar('erro');
    dizer(
      lance.uci === exercicio.errada.uci
        ? `Foi ${notacaoPortuguesa(lance.san)} que jogaste na partida.`
        : `${NOMES_DOS_EFEITOS[qual]}: ainda não é ${notacaoPortuguesa(lance.san)}.`,
      'desvio',
      resposta ? `O adversário pode responder ${notacaoPortuguesa(resposta)}.` : 'Tenta outra vez.',
    );
    botaoTentar.hidden = false;
    botaoMostrar.hidden = false;
  }

  /** Falhar, pedir uma pista ou ver a resposta: o erro volta mais cedo. */
  function precisouDeAjuda(): void {
    if (!exercicio.aPrimeira) return;
    exercicio.aPrimeira = false;
    progresso.responderAoErro(exercicio.erro, false);
  }

  /** Desistir desta: vês a resposta, e conta como ajuda. */
  function mostrarSolucao(): void {
    precisouDeAjuda();
    exercicio.repetir();
    dizer('Aqui está a resposta.', '', 'Conta como ajuda. Volta a aparecer amanhã, para tentares sozinho.');
    efeito.replaceChildren();
    botaoPista.hidden = true;
    botaoTentar.hidden = true;
    resolvido();
  }

  function acertaste(lance: Lance): void {
    let nota = 'Volta a aparecer amanhã, para tentares sem ajuda.';
    if (exercicio.aPrimeira) {
      certos++;
      const depois = progresso.responderAoErro(exercicio.erro, true);
      nota =
        depois && aprendido(depois)
          ? 'Acertaste duas vezes seguidas: este erro está aprendido.'
          : 'Volta a aparecer daqui a 3 dias. Se acertares outra vez, fica aprendido.';
    }
    sons.tocar('fim');
    dizer(`Isso mesmo! ${notacaoPortuguesa(lance.san)} é uma boa jogada.`, 'certo', nota);
    resolvido();
  }

  /** O erro está visto: mostra o que havia de mal na jogada da partida, e o que era melhor. */
  function resolvido(): void {
    limparPista();
    botaoMostrar.hidden = true;
    botaoSeguinte.textContent = passo?.ultimo || (!passo && porVer.length === 0) ? 'Acabar' : 'Seguinte';
    botaoSeguinte.hidden = false;
    const { erro } = exercicio;
    void porque.abrir({ fen: erro.fen, jogada: erro.jogada, classe: erro.oportunidade ? 'oportunidade' : 'erro', castigo: [], melhor: [] }, novaTarefa());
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
