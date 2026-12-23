import type { ErroGuardado } from '../progresso/erros.ts';
import { aprendido } from '../progresso/erros.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { Lance } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import { Exercicio } from '../treino/exercicio.ts';
import { julgarJogada, type Juizo } from '../treino/juiz.ts';
import { pistaDoMotor } from '../treino/pista-do-motor.ts';
import type { Pista } from '../treino/treino.ts';
import { eBoa } from '../vantagem/efeito.ts';
import { escreverComLado } from '../vantagem/vantagem.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { el } from './dom.ts';
import { etiquetaDoEfeito, NOMES_DOS_EFEITOS } from './efeitos.ts';
import { motorDoBot } from './motor-da-app.ts';
import type { Ecra } from './navegacao.ts';
import { faixaDoPasso, type Passo } from './passo.ts';
import type { Sons } from './sons.ts';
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
  let pistaDada: Required<Pista> | null = null;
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
  const botaoSeguinte = botao('Seguinte', seguinte, 'principal');

  const elemento = el(
    'main',
    { className: 'treino' },
    el('header', {}, botaoVoltar(aoVoltar), titulo, el('span', { className: 'redondo' })),
    el('div', { className: 'mensagens' }, passo && faixaDoPasso(passo), mensagem),
    el('div', { className: 'mesa' }, caixa),
    el('div', { className: 'painel' }, el('div', { className: 'faixa' }, efeito), pista),
    el('div', { className: 'barra' }, el('div', { className: 'botoes' }, botaoTentar, botaoPista, botaoSeguinte)),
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
      `Jogas de ${exercicio.cor}. Vale qualquer jogada boa.`,
    );
    botaoTentar.hidden = true;
    botaoSeguinte.hidden = true;
    botaoPista.hidden = false;
    botaoPista.disabled = false;
  }

  function limparPista(): void {
    pistaDada = null;
    pista.hidden = true;
    pista.replaceChildren();
    botaoPista.textContent = 'Pista';
    tabuleiro.mostrarPista(null);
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
    sons.tocar(lance.san.includes('x') ? 'captura' : 'jogada');
    tabuleiro.mostrarPista(null);
    mostrarPosicao();
    await avaliar(lance);
  }

  async function avaliar(lance: Lance): Promise<void> {
    const sinal = novaTarefa();
    const { erro } = exercicio;
    botaoPista.hidden = true;
    dizer(`${notacaoPortuguesa(lance.san)}…`, '', 'A ver se a jogada é boa.');
    try {
      const juizo = await julgarJogada(motorDoBot.obter(), erro.fen, lance.uci, sinal);
      const chave = erro.fen.split(' ').slice(0, 4).join(' ');
      const conhecida = [...repertorios.values()].some((r) => r.julgar(chave, lance.uci) === 'na-linha');
      // As jogadas do repertório valem sempre, mesmo que o motor prefira outra por pouco.
      if (conhecida && !eBoa(juizo.efeito)) juizo.efeito = 'boa';
      efeito.replaceChildren(...etiquetaDoEfeito({ n: 1, lance, ...juizo }));
      if (eBoa(juizo.efeito)) acertaste(lance, sinal);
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
    if (exercicio.aPrimeira) {
      exercicio.aPrimeira = false;
      progresso.responderAoErro(exercicio.erro, false);
    }
    sons.tocar('erro');
    dizer(
      lance.uci === exercicio.errada.uci
        ? `Foi ${notacaoPortuguesa(lance.san)} que jogaste na partida.`
        : `${NOMES_DOS_EFEITOS[qual]}: ainda não é ${notacaoPortuguesa(lance.san)}.`,
      'desvio',
      resposta ? `O adversário pode responder ${notacaoPortuguesa(resposta)}.` : 'Tenta outra vez.',
    );
    botaoTentar.hidden = false;
  }

  function acertaste(lance: Lance, sinal: AbortSignal): void {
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
    limparPista();
    botaoSeguinte.textContent = passo?.ultimo || (!passo && porVer.length === 0) ? 'Acabar' : 'Seguinte';
    botaoSeguinte.hidden = false;
    void explicarOErro(sinal);
  }

  /** Depois de acertares, mostra o que havia de mal na jogada da partida. */
  async function explicarOErro(sinal: AbortSignal): Promise<void> {
    const { erro, errada } = exercicio;
    try {
      const { efeito: qual, antes, depois, resposta } = await julgarJogada(
        motorDoBot.obter(),
        erro.fen,
        erro.jogada,
        sinal,
      );
      if (eBoa(qual)) return; // Com mais tempo para pensar, afinal a jogada não era má.
      const jogada = notacaoPortuguesa(errada.san);
      pista.replaceChildren(
        el('p', {}, el('strong', {}, `Porque é que ${jogada} era um erro?`)),
        el(
          'p',
          {},
          resposta && `O adversário podia responder ${notacaoPortuguesa(resposta)}. `,
          `A vantagem passava de ${escreverComLado(antes)} para ${escreverComLado(depois)}.`,
        ),
      );
      pista.hidden = false;
    } catch {
      // É só um extra: sem motor, fica por explicar.
    }
  }

  /** 1.º clique: a ideia. 2.º clique: a jogada. */
  async function mostrarPista(): Promise<void> {
    const mostrarJogada = pistaDada !== null;
    if (!pistaDada) {
      const sinal = novaTarefa();
      botaoPista.disabled = true;
      try {
        pistaDada = await pistaDoMotor(motorDoBot.obter(), exercicio.jogo, sinal);
      } catch {
        if (sinal.aborted) return;
        motorDoBot.reiniciar();
        botaoPista.disabled = false;
        return dizer('Não consegui calcular uma pista.', 'desvio');
      }
    }
    if (exercicio.aPrimeira) {
      exercicio.aPrimeira = false;
      progresso.responderAoErro(exercicio.erro, false);
    }
    const { ideia, jogada } = pistaDada;
    pista.replaceChildren(el('p', {}, ideia));
    if (mostrarJogada) {
      pista.append(el('p', {}, 'Jogada: ', el('strong', {}, notacaoPortuguesa(jogada.san))));
      tabuleiro.mostrarPista(jogada.uci);
    }
    pista.hidden = false;
    botaoPista.textContent = 'Mostrar a jogada';
    botaoPista.disabled = mostrarJogada;
  }

  return {
    elemento,
    iniciar: () => {
      if (!abrirProxima()) return seguinte();
      tabuleiro = new Tabuleiro(caixa, exercicio.cor, {
        aoMover: (de, para) => void aoMover(de, para),
        aoDesenhar: () => {},
      });
      motorDoBot.obter(); // Começa já a carregar, para a primeira resposta ser rápida.
      comecar();
    },
    fechar: () => {
      saiu = true;
      tarefa.abort();
      tabuleiro?.destruir();
    },
  };
}
