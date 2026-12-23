import { BotFraco } from '../bot/bot-fraco.ts';
import { BotRepertorio } from '../bot/bot-repertorio.ts';
import { nivelNumero } from '../bot/niveis.ts';
import { PassagemEmCurso } from '../progresso/passagem.ts';
import type { Passagem, Progresso } from '../progresso/progresso.ts';
import type { FimDeJogo, Lance } from '../regras/jogo.ts';
import { escreverJogadas, notacaoPortuguesa } from '../regras/notacao.ts';
import { nomeDuranteOTreino } from '../repertorio/nomes.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import type { Confianca } from '../repertorio/tipos.ts';
import { julgarDesvio } from '../treino/juiz.ts';
import type { Escolha } from '../treino/escolha.ts';
import { Partida } from '../treino/partida.ts';
import { pistaDoMotor } from '../treino/pista-do-motor.ts';
import { Treino, type Pista } from '../treino/treino.ts';
import { barraDeDesenho } from './barra-desenho.ts';
import { el, ligacaoSegura } from './dom.ts';
import { escolhaDeNivel } from './escolha-de-nivel.ts';
import { icone } from './icones.ts';
import { listaDeJogadas, type Passo } from './lista-jogadas.ts';
import { obterMotor, reiniciarMotor } from './motor-da-app.ts';
import type { Preferencias } from './preferencias.ts';
import type { Sons } from './sons.ts';
import { Tabuleiro } from './tabuleiro.ts';

const ESPERA_DO_BOT_MS = 450;
const ESPERA_AO_SAIR_MS = 300;

type Tom = 'normal' | 'certo' | 'desvio' | 'fora' | 'fim';

const EMPATES: Record<Exclude<FimDeJogo['motivo'], 'mate'>, string> = {
  afogado: 'Empate por afogamento: não há jogadas legais.',
  material: 'Empate: não há peças que cheguem para dar mate.',
  repeticao: 'Empate por repetição de posição.',
  'cinquenta-lances': 'Empate: 50 lances sem capturas nem peões.',
};

const CONFIANCA: Record<Confianca, { texto: string; classe: string }> = {
  'fonte lida': { texto: 'Teoria confirmada na fonte.', classe: 'certo' },
  'por confirmar': {
    texto: 'Por confirmar: só foi visto um excerto da fonte, ou ela não cobre a linha toda.',
    classe: 'fora',
  },
  'só Stockfish': { texto: 'Só Stockfish: as jogadas são boas, mas não é teoria de livro.', classe: '' },
};

/** Setas do teclado, para quem está no PC. */
const TECLAS: Partial<Record<string, Passo>> = {
  ArrowLeft: 'anterior',
  ArrowRight: 'seguinte',
  Home: 'inicio',
  End: 'fim',
};

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Em palavras, porque os "peões" do motor não são os peões que se contam no tabuleiro. */
const gravidade = (jogada: string, perda: number): string =>
  perda < 150
    ? `Erro: ${jogada} piora um pouco a tua posição.`
    : perda < 300
      ? `Erro: ${jogada} piora bastante a tua posição.`
      : `Erro grave: ${jogada} piora muito a tua posição.`;

const resumo = ({ erros, comAjuda }: Passagem, sabida: boolean): string => {
  if (erros > 0) return `Com ${erros} ${erros === 1 ? 'erro' : 'erros'}. Vai aparecer mais vezes.`;
  if (comAjuda) return 'Sem erros, mas com pistas.';
  return sabida
    ? 'Sem erros nem pistas. Já sabes esta linha!'
    : 'Sem erros nem pistas. Mais uma vez assim e fica sabida.';
};

export interface PedidoDeTreino {
  escolha: Escolha;
  repertorios: ReadonlyMap<string, Repertorio>;
  progresso: Progresso;
  preferencias: Preferencias;
  sons: Sons;
  aoSair(): void;
}

export function ecraTreino({
  escolha: { linhas },
  repertorios,
  progresso,
  preferencias,
  sons,
  aoSair,
}: PedidoDeTreino): { elemento: HTMLElement; iniciar: () => void } {
  const bot = new BotRepertorio(linhas, Math.random, (l) => progresso.frequencia(l.id));
  let treino = sortearTreino();
  let passagem = new PassagemEmCurso();
  /** Só existe depois de escolheres continuar para lá da linha. */
  let partida: Partida | null = null;
  let pistaDaPartida: Required<Pista> | null = null;
  let tabuleiro: Tabuleiro;
  /** Quantas jogadas estão feitas na posição que andas a rever, ou null se vês o jogo. */
  let aRever: number | null = null;
  /** A jogada da pista, para voltar a mostrar a seta quando voltares ao jogo. */
  let setaDaPista: string | null = null;
  let saiu = false;
  /** Cancela o que estiver pendente (esperas e contas do motor) quando a situação muda. */
  let tarefa = new AbortController();

  const caixa = el('div', { className: 'tabuleiro' });
  const mensagem = el('p', { className: 'mensagem' });
  mensagem.setAttribute('role', 'status');
  const mensagemDoPassado = el('p', { className: 'mensagem', hidden: true });
  mensagemDoPassado.setAttribute('role', 'status');
  const pista = el('div', { className: 'pista', hidden: true });
  const detalhes = el('div', { className: 'pista', hidden: true });
  const jogadas = listaDeJogadas(irPara);
  const nivel = escolhaDeNivel(progresso);
  const desenho = barraDeDesenho(() => tabuleiro);

  const botao = (texto: string, onclick: () => void, className = '') =>
    el('button', { type: 'button', className, onclick }, texto);
  const botaoPista = botao('Pista', () => void mostrarPista());
  const botaoRepetir = botao('Repetir', repetir, 'principal');
  const botaoProxima = botao('Próxima linha', novaLinha, 'principal');
  const botaoContinuar = botao('Continuar a partida', continuarPartida);
  const botaoOutra = botao('Outra linha', novaLinha);
  const botaoSom = el('button', { type: 'button', className: 'redondo', title: 'Som', onclick: trocarSom });
  botaoSom.setAttribute('aria-label', 'Som');
  const botaoTentar = botao('Tentar outra vez', () => void jogadaDoBot(), 'principal');

  const titulo = el('h1', {});
  const voltar = el('button', { type: 'button', className: 'redondo', title: 'Início', onclick: () => void sair() });
  voltar.setAttribute('aria-label', 'Voltar ao início');
  voltar.append(icone('voltar'));

  const elemento = el(
    'main',
    { className: 'treino' },
    el('header', {}, voltar, titulo, botaoSom),
    el('div', { className: 'mensagens' }, mensagem, mensagemDoPassado),
    caixa,
    el(
      'div',
      { className: 'painel' },
      detalhes,
      pista,
      jogadas.lista,
      jogadas.navegacao,
      nivel,
      el('p', { className: 'nota so-pc' }, 'Setas ← → do teclado: ver jogadas. Botão direito: desenhar.'),
    ),
    el(
      'div',
      { className: 'barra' },
      desenho.elemento,
      el(
        'div',
        { className: 'botoes' },
        botaoTentar,
        botaoRepetir,
        botaoProxima,
        botaoContinuar,
        botaoPista,
        desenho.botao,
        botaoOutra,
      ),
    ),
  );

  function sortearTreino(): Treino {
    const linha = bot.proximaLinha();
    return new Treino(linha, repertorios.get(linha.abertura)!, bot);
  }

  function novaTarefa(): AbortSignal {
    tarefa.abort();
    tarefa = new AbortController();
    return tarefa.signal;
  }

  // ---------- Desenho ----------

  function dizer(texto: string, tom: Tom = 'normal', extra: Node | string = ''): void {
    mensagem.className = `mensagem ${tom}`;
    mensagem.replaceChildren(el('span', {}, texto), extra);
    detalhes.hidden = true;
  }

  function limparPista(): void {
    pistaDaPartida = null;
    pista.hidden = true;
    pista.replaceChildren();
    botaoPista.textContent = 'Pista';
    setaDaPista = null;
    tabuleiro.mostrarPista(null);
  }

  /** Põe no tabuleiro o jogo, ou a jogada anterior que estiveres a rever. */
  function mostrarPosicao(): void {
    const { jogo } = treino;
    const { historico } = jogo;
    const estado = partida?.estado ?? treino.estado;
    const vista = jogo.vista(aRever ?? undefined);
    const podeMover = aRever === null && estado === 'vez-do-utilizador';
    tabuleiro.mostrar(vista, podeMover ? jogo.destinos : undefined);
    tabuleiro.mostrarPista(aRever === null ? setaDaPista : null);
    jogadas.mostrar(historico, aRever ?? historico.length, estado === 'desvio');

    mensagem.hidden = aRever !== null;
    mensagemDoPassado.hidden = aRever === null;
    if (aRever === null) return;
    const { ultimo } = vista;
    const numero = `${Math.ceil(aRever / 2)}${ultimo?.cor === 'pretas' ? '...' : '.'}`;
    mensagemDoPassado.replaceChildren(
      el('span', {}, ultimo ? `A ver ${numero}${notacaoPortuguesa(ultimo.san)}.` : 'A ver a posição inicial.'),
      el('small', {}, 'É só para ver. Volta à última jogada para continuares.'),
    );
  }

  /** Só o nome do que já está no tabuleiro: o da variante escolhida denunciava as jogadas a seguir. */
  function mostrarNome(): void {
    const { abertura, oficial } = treino.linha;
    titulo.textContent = oficial
      ? (nomeDuranteOTreino(treino.jogo.posicoes)?.nome ?? 'Posição inicial')
      : abertura;
  }

  function irPara(posicao: number): void {
    aRever = posicao === treino.jogo.historico.length ? null : posicao;
    mostrarPosicao();
  }

  function atualizar(): void {
    const estado = partida?.estado ?? treino.estado;
    const { jogo } = treino;
    const acabou = estado === 'fim-da-linha' || estado === 'acabou';
    aRever = null; // Uma jogada nova traz-te sempre de volta ao jogo.
    mostrarPosicao();
    mostrarNome();
    botaoPista.hidden = estado === 'desvio' || acabou;
    botaoPista.disabled = estado !== 'vez-do-utilizador';
    botaoRepetir.hidden = estado !== 'desvio';
    botaoProxima.hidden = !acabou;
    botaoContinuar.hidden = estado !== 'fim-da-linha' || jogo.fim !== null;
    botaoOutra.hidden = acabou;
    botaoTentar.hidden = true;
    nivel.hidden = !partida && botaoContinuar.hidden;
  }

  /** O som de uma jogada acabada de fazer. */
  const soar = (lance: Lance): void => sons.tocar(lance.san.includes('x') ? 'captura' : 'jogada');

  function trocarSom(): void {
    preferencias.som = !preferencias.som;
    mostrarSom();
    sons.tocar('jogada');
  }

  function mostrarSom(): void {
    botaoSom.replaceChildren(icone(preferencias.som ? 'som' : 'semSom'));
    botaoSom.setAttribute('aria-pressed', String(preferencias.som));
  }

  // ---------- Linha ----------

  /** Decide o que acontece a seguir a cada jogada dentro da linha. */
  function avancar(textoDaVez: string, tom: Tom = 'normal'): void {
    const sinal = novaTarefa();
    atualizar();
    switch (treino.estado) {
      case 'vez-do-bot':
        dizer(textoDaVez, tom);
        void esperar(ESPERA_DO_BOT_MS).then(() => {
          if (sinal.aborted) return;
          const lance = treino.jogarBot();
          if (lance) soar(lance);
          avancar(lance ? `O bot jogou ${notacaoPortuguesa(lance.san)}. É a tua vez.` : 'É a tua vez.');
        });
        break;
      case 'vez-do-utilizador':
        dizer(textoDaVez, tom);
        break;
      case 'desvio':
        void explicarDesvio(sinal);
        break;
      case 'fim-da-linha':
        mostrarFimDaLinha();
        break;
    }
  }

  /** Avisa logo e, quando o motor acabar as contas, diz se a jogada era boa. */
  async function explicarDesvio(sinal: AbortSignal): Promise<void> {
    const { fenAntes, lance } = treino.desvio!;
    dizer('Saíste da linha.', 'desvio', el('small', {}, 'A ver se a jogada é boa…'));
    try {
      // As contas continuam mesmo que repitas logo, para o erro ficar registado.
      const contas = julgarDesvio(obterMotor(), fenAntes, lance.uci);
      passagem.juntar(contas);
      const juizo = await contas;
      if (sinal.aborted) return;
      if (juizo.tipo === 'erro') {
        sons.tocar('erro');
        dizer(
          gravidade(notacaoPortuguesa(lance.san), juizo.perda),
          'desvio',
          el(
            'small',
            {},
            juizo.resposta
              ? `O adversário pode responder ${notacaoPortuguesa(juizo.resposta)}.`
              : 'Volta atrás e tenta outra vez.',
          ),
        );
      } else {
        dizer(
          `Fora do repertório: ${notacaoPortuguesa(lance.san)} é uma boa jogada, mas não é a da linha.`,
          'fora',
          el('small', {}, 'Repete para treinares a linha, ou continua a partida a partir daqui.'),
        );
        botaoContinuar.hidden = treino.jogo.fim !== null;
        nivel.hidden = botaoContinuar.hidden;
      }
    } catch {
      reiniciarMotor();
      if (sinal.aborted) return;
      dizer('Saíste da linha.', 'desvio', el('small', {}, 'Não consegui avaliar a jogada.'));
    }
  }

  function mostrarFimDaLinha(): void {
    const resultado = el('small', {});
    void guardarPassagem(true).then((p) => {
      if (p) resultado.textContent = resumo(p, progresso.estado(treino.linhaFeita.id) === 'sabida');
    });
    const { variante, nome, jogadas: daLinha, oficial, fonte, fonteUrl, confianca } = treino.linhaFeita;
    const url = ligacaoSegura(fonteUrl);
    sons.tocar('fim');
    dizer('Linha completa!', 'fim', resultado);
    detalhes.replaceChildren(
      el('p', {}, el('strong', {}, `${variante}: ${nome}`)),
      el(
        'p',
        { className: 'nota' },
        `${oficial ? `${oficial.eco} · ` : ''}${escreverJogadas(daLinha.map((j) => j.san))}`,
      ),
      confianca
        ? el('p', { className: `confianca ${CONFIANCA[confianca].classe}` }, CONFIANCA[confianca].texto)
        : '',
      fonte
        ? el(
            'p',
            { className: 'nota' },
            'Fonte: ',
            url ? el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, fonte) : fonte,
          )
        : '',
    );
    detalhes.hidden = false;
  }

  /** Guarda o que aconteceu nesta linha. Chamar outra vez não conta a dobrar. */
  async function guardarPassagem(completa: boolean): Promise<Passagem | null> {
    const { id } = completa ? treino.linhaFeita : treino.linha;
    const resultado = await passagem.terminar(completa);
    if (resultado) progresso.registar(id, resultado);
    return resultado;
  }

  function repetir(): void {
    treino.repetir();
    avancar('Tenta outra vez.');
  }

  function novaLinha(): void {
    void guardarPassagem(false);
    partida = null;
    treino = sortearTreino();
    passagem = new PassagemEmCurso();
    comecar();
  }

  function comecar(): void {
    limparPista();
    tabuleiro.virar(treino.linha.cor);
    avancar(treino.linha.cor === 'brancas' ? 'Jogas de brancas. Começas tu.' : 'Jogas de pretas.');
  }

  // ---------- Partida depois da linha ----------

  function continuarPartida(): void {
    void guardarPassagem(false);
    partida = new Partida(treino.jogo, treino.linha.cor);
    avancarPartida('A partida continua. É a tua vez.');
  }

  function avancarPartida(textoDaVez: string): void {
    limparPista();
    atualizar();
    if (partida!.estado === 'vez-do-bot') void jogadaDoBot();
    else if (partida!.estado === 'vez-do-utilizador') dizer(textoDaVez);
    else mostrarFimDaPartida(partida!.fim!);
  }

  async function jogadaDoBot(): Promise<void> {
    const sinal = novaTarefa();
    atualizar();
    dizer('O bot está a pensar…');
    try {
      const pensar = new BotFraco(obterMotor()).pensar(
        treino.jogo,
        nivelNumero(progresso.nivel),
        sinal,
      );
      const [uci] = await Promise.all([pensar, esperar(ESPERA_DO_BOT_MS)]);
      if (sinal.aborted) return;
      const lance = partida!.jogarBot(uci)!;
      soar(lance);
      avancarPartida(`O bot jogou ${notacaoPortuguesa(lance.san)}. É a tua vez.`);
    } catch {
      if (sinal.aborted) return;
      reiniciarMotor();
      dizer('O bot não conseguiu jogar.', 'desvio');
      botaoTentar.hidden = false;
    }
  }

  function mostrarFimDaPartida(fim: FimDeJogo): void {
    if (fim.vencedor) sons.tocar(fim.vencedor === treino.linha.cor ? 'fim' : 'erro');
    if (fim.motivo !== 'mate') dizer(EMPATES[fim.motivo], 'fim');
    else if (fim.vencedor === partida!.cor) dizer('Xeque-mate! Ganhaste.', 'fim');
    else dizer('Xeque-mate. Desta vez ganhou o bot.', 'desvio');
  }

  // ---------- Ações do utilizador ----------

  async function aoMover(de: string, para: string): Promise<void> {
    if (saiu) return;
    const { jogo } = treino;
    let promocao: string | undefined;
    if (jogo.promove(de, para)) {
      const escolhida = await tabuleiro.escolherPromocao();
      if (!escolhida) return mostrarPosicao();
      promocao = escolhida;
    }
    limparPista();
    if (partida) {
      novaTarefa();
      const lance = partida.jogar(de, para, promocao);
      if (!lance) return atualizar();
      soar(lance);
      avancarPartida('É a tua vez.');
    } else {
      const lance = treino.jogar(de, para, promocao);
      if (!lance) return atualizar();
      soar(lance);
      avancar('Certo!', 'certo');
    }
  }

  /** 1.º clique: a ideia. 2.º clique: a jogada. */
  async function mostrarPista(): Promise<void> {
    if (aRever !== null) irPara(treino.jogo.historico.length);
    let dada: Pista | null;
    if (!partida) {
      dada = treino.pedirPista();
      if (dada) passagem.comAjuda = true;
    } else {
      if (pistaDaPartida) dada = pistaDaPartida;
      else {
        const sinal = novaTarefa();
        botaoPista.disabled = true;
        try {
          pistaDaPartida = await pistaDoMotor(obterMotor(), partida.jogo, sinal);
        } catch {
          if (sinal.aborted) return;
          reiniciarMotor();
          dizer('Não consegui calcular uma pista.', 'desvio');
        }
        botaoPista.disabled = false;
        dada = pistaDaPartida && { ideia: pistaDaPartida.ideia };
      }
    }
    if (!dada) return;
    pista.hidden = false;
    pista.replaceChildren(el('p', {}, dada.ideia));
    if (dada.jogada) {
      pista.append(el('p', {}, 'Jogada: ', el('strong', {}, notacaoPortuguesa(dada.jogada.san))));
      setaDaPista = dada.jogada.uci;
      tabuleiro.mostrarPista(aRever === null ? setaDaPista : null);
      botaoPista.disabled = true;
    } else {
      botaoPista.textContent = 'Mostrar a jogada';
    }
  }

  function aoTeclar(e: KeyboardEvent): void {
    const passo = TECLAS[e.key];
    if (!passo || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    jogadas.andar(passo);
  }

  async function sair(): Promise<void> {
    if (saiu) return;
    saiu = true;
    document.removeEventListener('keydown', aoTeclar);
    tarefa.abort();
    // Dá tempo a gravar, para o início já mostrar as linhas a rever. Se o motor ainda estiver
    // a fazer contas, não ficas à espera: o erro é gravado quando ele acabar.
    await Promise.race([guardarPassagem(false), esperar(ESPERA_AO_SAIR_MS)]);
    tabuleiro.destruir();
    aoSair();
  }

  return {
    elemento,
    // O tabuleiro precisa de já estar na página para saber o seu tamanho.
    iniciar: () => {
      tabuleiro = new Tabuleiro(caixa, treino.linha.cor, {
        aoMover: (de, para) => void aoMover(de, para),
        aoDesenhar: (quantos) => desenho.contar(quantos),
      });
      document.addEventListener('keydown', aoTeclar);
      mostrarSom();
      obterMotor(); // Começa já a carregar, para a primeira avaliação ser rápida.
      comecar();
    },
  };
}
