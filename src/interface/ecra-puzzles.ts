import type { Progresso } from '../progresso/progresso.ts';
import { TEMAS, type Puzzle, type Tema } from '../puzzles/base.ts';
import { PERTO, procurarPuzzle, type EscolhaDePuzzles } from '../puzzles/escolha.ts';
import { pontoFraco } from '../puzzles/ponto-fraco.ts';
import { Resolucao } from '../puzzles/resolucao.ts';
import { Sequencia } from '../puzzles/sequencia.ts';
import { COMECA_EM, EXPLICACOES, ideiaDoPuzzle } from '../puzzles/temas.ts';
import type { Lance } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { barraDeBotoes, el, revelar } from './dom.ts';
import type { Ecra } from './navegacao.ts';
import { faixaDoPasso, type Passo } from './passo.ts';
import { somDoLance, type Sons } from './sons.ts';
import { Tabuleiro } from './tabuleiro.ts';

/** Para veres a posição antes de o adversário jogar. */
const ESPERA_DO_ADVERSARIO_MS = 500;
/** Numa sequência, o puzzle seguinte entra sozinho. */
const ESPERA_DO_SEGUINTE_MS = 800;

export interface PedidoDosPuzzles {
  progresso: Progresso;
  sons: Sons;
  escolha: EscolhaDePuzzles;
  /** Só quando faz parte do treino de hoje: aí é um puzzle só, e pode ter de ser um dos que falhaste. */
  passo?: Passo | undefined;
  rever?: boolean;
  /** Puzzles cada vez mais difíceis, sem pistas, até falhares um. */
  emSequencia?: boolean;
  aoVoltar(): void;
}

/** Puzzles do Lichess perto do teu nível. Os que falhares voltam noutro dia. */
export function ecraPuzzles(pedido: PedidoDosPuzzles): Ecra {
  const { progresso, sons, escolha, passo, rever = true, emSequencia = false, aoVoltar } = pedido;
  let sequencia = emSequencia ? new Sequencia() : null;
  let resolucao: Resolucao;
  let tabuleiro: Tabuleiro | null = null;
  /** É um dos que falhaste noutro dia: não mexe no nível. */
  let aRever = false;
  let comIdeia = false;
  let saiu = false;
  /** No treino de hoje os temas vêm sempre misturados. */
  const tema = (): Tema | null => (passo || emSequencia ? null : escolha.tema);
  /** Muda a cada puzzle, para uma espera antiga não mexer no seguinte. */
  let vez = 0;

  const caixa = el('div', { className: 'tabuleiro' });
  const mensagem = el('p', { className: 'mensagem' });
  mensagem.setAttribute('role', 'status');
  const pista = el('div', { className: 'pista', hidden: true });
  const nivel = el('p', { className: 'efeito' });

  const escolherTema = passo || emSequencia ? null : seletorDeTema(progresso.puzzles.nivel, escolha.tema, (novo) => {
    escolha.tema = novo;
    void abrir();
  });

  const botao = (texto: string, onclick: () => void, className = '') =>
    el('button', { type: 'button', className, onclick }, texto);
  const botaoTentar = botao('Tentar outra vez', repetir, 'principal');
  const botaoPista = botao('Pista', mostrarPista);
  const botaoSeguinte = botao(emSequencia ? 'Outra vez' : passo?.ultimo ? 'Acabar' : 'Seguinte', seguinte, 'principal');

  const elemento = el(
    'main',
    { className: 'treino' },
    el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, emSequencia ? 'Sequência' : 'Puzzle'), el('span', { className: 'redondo' })),
    el('div', { className: 'mensagens' }, passo && faixaDoPasso(passo), mensagem),
    el('div', { className: 'mesa' }, caixa),
    el('div', { className: 'painel' }, el('div', { className: 'faixa' }, nivel, escolherTema), pista),
    el('div', { className: 'barra' }, barraDeBotoes(botaoTentar, botaoPista, botaoSeguinte)),
  );

  function dizer(texto: string, tom = '', nota = ''): void {
    mensagem.className = `mensagem ${tom}`;
    mensagem.replaceChildren(el('span', {}, texto), nota && el('small', {}, nota));
  }

  function mostrarBotoes(...visiveis: HTMLElement[]): void {
    for (const b of [botaoTentar, botaoPista, botaoSeguinte]) b.hidden = !visiveis.includes(b);
  }

  function mostrarPosicao(): void {
    const { jogo, eATuaVez } = resolucao;
    tabuleiro?.mostrar(jogo.vista(), eATuaVez ? jogo.destinos : undefined);
  }

  function limparPista(): void {
    comIdeia = false;
    pista.hidden = true;
    botaoPista.textContent = 'Pista';
    botaoPista.disabled = false;
    tabuleiro?.mostrarPista(null);
  }

  // ---------- Escolher ----------

  /** Primeiro os que falhaste e já podem voltar. Com um tema escolhido, só vêm os novos desse tema. */
  async function proximo(): Promise<{ puzzle: Puzzle | undefined; falhado: boolean }> {
    const { puzzles } = progresso;
    if (sequencia) {
      return { puzzle: await escolha.proximo({ ...sequencia.onde, vistos: puzzles.vistos }), falhado: false };
    }
    const falhados = rever && !tema() ? progresso.puzzlesPorRever().map(({ id }) => id) : [];
    const falhado = await procurarPuzzle(falhados, puzzles.nivel);
    const novo = () => escolha.proximo({ ...puzzles, fraco: pontoFraco(puzzles.temas)?.tema }, tema());
    return { puzzle: falhado ?? (await novo()), falhado: falhado !== undefined };
  }

  async function abrir(): Promise<void> {
    const esta = ++vez;
    try {
      const { puzzle, falhado } = await proximo();
      if (saiu || esta !== vez || !puzzle) return;
      aRever = falhado;
      comecar(puzzle);
    } catch {
      if (saiu || esta !== vez) return;
      dizer('Não consegui abrir os puzzles.', 'desvio', 'Fecha e volta a abrir a app. Da primeira vez, é preciso internet.');
      // No treino de hoje, um puzzle em falta não pode prender o resto.
      mostrarBotoes(...(passo ? [botaoSeguinte] : []));
    }
  }

  function comecar(puzzle: Puzzle): void {
    resolucao = new Resolucao(puzzle);
    tabuleiro ??= new Tabuleiro(caixa, puzzle.cor, {
      aoMover: (de, para) => void aoMover(de, para),
      aoDesenhar: () => {},
    });
    tabuleiro.virar(puzzle.cor);
    limparPista();
    mostrarNivel();
    mostrarBotoes();
    mostrarPosicao();
    dizer(`Jogas de ${puzzle.cor}.`, '', 'O adversário joga primeiro.');
    jogaOAdversario();
  }

  /** Só há uma solução. O tema não se diz, porque já era meia resposta. */
  function perguntar(jogada: Lance | null): void {
    const jogou = jogada && `O adversário jogou ${notacaoPortuguesa(jogada.san)}.`;
    if (resolucao.noInicio) {
      dizer('Encontra a melhor jogada.', '', `Jogas de ${resolucao.puzzle.cor}. ${jogou ?? ''}`);
    } else dizer('Certo! E agora?', 'certo', `${jogou ?? ''} Encontra a jogada seguinte.`);
    mostrarBotoes(...(sequencia ? [] : [botaoPista]));
  }

  // ---------- Jogar ----------

  function jogaOAdversario(): void {
    const esta = vez;
    setTimeout(() => {
      if (saiu || esta !== vez) return;
      const lance = resolucao.jogarAdversario();
      if (lance) sons.tocar(somDoLance(lance.san));
      mostrarPosicao();
      perguntar(lance);
    }, ESPERA_DO_ADVERSARIO_MS);
  }

  async function aoMover(de: string, para: string): Promise<void> {
    if (saiu || !resolucao.eATuaVez) return;
    let promocao: string | undefined;
    if (resolucao.jogo.promove(de, para)) {
      const escolhida = await tabuleiro!.escolherPromocao();
      if (saiu) return;
      if (!escolhida) return mostrarPosicao();
      promocao = escolhida;
    }
    const eraAPrimeira = resolucao.aPrimeira;
    const jogada = resolucao.tentar(de, para, promocao);
    if (!jogada) return mostrarPosicao();
    const { lance, resultado } = jogada;
    sons.tocar(somDoLance(lance.san));
    limparPista();
    mostrarPosicao();
    if (resultado === 'errada') falhaste(lance, eraAPrimeira);
    else if (resultado === 'resolvido') resolveste(lance);
    else {
      mostrarBotoes();
      dizer('Certo!', 'certo', 'Vamos ver o que o adversário responde.');
      jogaOAdversario();
    }
  }

  function falhaste(lance: Lance, eraAPrimeira: boolean): void {
    if (eraAPrimeira) registar(false);
    sons.tocar('erro');
    if (sequencia) return acabouASequencia(sequencia, lance);
    dizer(`Ainda não é ${notacaoPortuguesa(lance.san)}.`, 'desvio', 'Tenta outra vez, ou pede uma pista.');
    mostrarBotoes(botaoTentar);
  }

  /** Mostra a jogada que faltou e quantos fizeste seguidos. */
  function acabouASequencia({ seguidos }: Sequencia, lance: Lance): void {
    const recorde = progresso.baterRecorde('sequencia', seguidos);
    mostrarNivel();
    resolucao.repetir();
    const { certa } = resolucao;
    tabuleiro?.mostrar(resolucao.jogo.vista());
    if (certa) tabuleiro?.mostrarPista(certa.uci);
    dizer(
      seguidos === 1 ? 'Fizeste 1 puzzle seguido.' : `Fizeste ${seguidos} puzzles seguidos.`,
      'fim',
      recorde ? 'É o teu novo recorde.' : `Desta vez não era ${notacaoPortuguesa(lance.san)}.`,
    );
    explicarOTema(certa);
    mostrarBotoes(botaoSeguinte);
  }

  function repetir(): void {
    resolucao.repetir();
    mostrarPosicao();
    dizer('Encontra a melhor jogada.', '', `Jogas de ${resolucao.puzzle.cor}.`);
    mostrarBotoes(botaoPista);
  }

  function resolveste(lance: Lance): void {
    const { aPrimeira } = resolucao;
    if (aPrimeira) registar(true);
    sons.tocar('fim');
    if (sequencia) return continuarASequencia(sequencia);
    dizer(`Resolvido com ${notacaoPortuguesa(lance.san)}!`, 'certo', quandoVolta(aPrimeira));
    explicarOTema();
    mostrarBotoes(botaoSeguinte);
  }

  function continuarASequencia(esta: Sequencia): void {
    esta.passar(resolucao.puzzle.rating);
    mostrarNivel();
    dizer('Certo!', 'certo', 'O próximo é um pouco mais difícil.');
    mostrarBotoes();
    setTimeout(() => !saiu && void abrir(), ESPERA_DO_SEGUINTE_MS);
  }

  function explicarOTema(certa?: Lance): void {
    const { puzzle } = resolucao;
    const { nome, texto } = EXPLICACOES[puzzle.tema];
    pista.replaceChildren(
      ...(certa ? [el('p', {}, 'Era ', el('strong', {}, notacaoPortuguesa(certa.san)), '.')] : []),
      el('p', {}, el('strong', {}, `Tema: ${nome}`)),
      el('p', {}, texto),
      el(
        'p',
        { className: 'nota' },
        `Dificuldade ${puzzle.rating} · `,
        el(
          'a',
          { href: `https://lichess.org/training/${puzzle.id}`, target: '_blank', rel: 'noopener noreferrer' },
          'ver no Lichess',
        ),
      ),
    );
    // No fim de uma sequência, o que interessa ver primeiro é quantos fizeste.
    if (sequencia) pista.hidden = false;
    else revelar(pista);
  }

  function quandoVolta(aPrimeira: boolean): string {
    if (!aPrimeira) return 'Volta a aparecer daqui a 3 dias, para tentares sem ajuda.';
    if (!aRever) return 'Acertaste à primeira.';
    const aindaVolta = progresso.puzzles.falhados.some((f) => f.id === resolucao.puzzle.id);
    return aindaVolta ? 'Volta mais uma vez, daqui a 7 dias.' : 'Acertaste duas vezes seguidas: está aprendido.';
  }

  function seguinte(): void {
    if (passo) return passo.seguinte();
    if (sequencia) sequencia = new Sequencia();
    void abrir();
  }

  // ---------- Nível e pistas ----------

  /** Só a primeira tentativa conta. */
  function registar(acertou: boolean): void {
    const antes = progresso.puzzles.nivel;
    progresso.responderAoPuzzle({ ...resolucao.puzzle, comTema: tema() !== null, semNivel: emSequencia }, acertou);
    mostrarNivel(antes);
  }

  function mostrarNivel(antes?: number): void {
    if (sequencia) {
      const recorde = progresso.recorde('sequencia');
      nivel.replaceChildren(`Seguidos: ${sequencia.seguidos}`, el('small', {}, recorde > 0 ? `recorde: ${recorde}` : ''));
      return;
    }
    const agora = progresso.puzzles.nivel;
    const diferenca = agora - (antes ?? agora);
    nivel.replaceChildren(
      `Nível ${agora}`,
      el('small', {}, aRever ? 'revisão' : diferenca ? `${diferenca > 0 ? '+' : '−'}${Math.abs(diferenca)}` : ''),
    );
  }

  /** 1.º clique: a ideia. 2.º clique: a jogada. Pedir pista conta como falhar. */
  function mostrarPista(): void {
    const { certa } = resolucao;
    if (!certa) return;
    if (resolucao.aPrimeira) {
      resolucao.aPrimeira = false;
      registar(false);
    }
    pista.replaceChildren(el('p', {}, ideiaDoPuzzle(resolucao)));
    if (comIdeia) {
      pista.append(el('p', {}, 'Jogada: ', el('strong', {}, notacaoPortuguesa(certa.san))));
      tabuleiro?.mostrarPista(certa.uci);
      botaoPista.disabled = true;
    }
    comIdeia = true;
    revelar(pista);
    botaoPista.textContent = 'Mostrar a jogada';
  }

  return {
    elemento,
    iniciar: () => {
      mostrarBotoes();
      dizer('A abrir os puzzles…');
      void abrir();
    },
    fechar: () => {
      saiu = true;
      tabuleiro?.destruir();
    },
  };
}

/** Misturados, ou só de um tema. Os que começam acima do teu nível também se podem escolher, com aviso. */
function seletorDeTema(nivel: number, escolhido: Tema | null, aoMudar: (tema: Tema | null) => void): HTMLElement {
  const opcao = (tema: Tema) => {
    const acima = COMECA_EM[tema] > nivel + PERTO;
    return el('option', { value: tema }, EXPLICACOES[tema].nome + (acima ? ` (${COMECA_EM[tema]}+)` : ''));
  };
  const seletor = el('select', {}, el('option', { value: '' }, 'Temas misturados'), ...TEMAS.map(opcao));
  seletor.value = escolhido ?? '';
  seletor.setAttribute('aria-label', 'Tema dos puzzles');
  seletor.onchange = () => aoMudar(TEMAS.find((t) => t === seletor.value) ?? null);
  return seletor;
}
