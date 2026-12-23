import { Bot } from '../bot/bot.ts';
import { BotRepertorio } from '../bot/bot-repertorio.ts';
import { nivelDoElo } from '../bot/niveis.ts';
import { PassagemEmCurso } from '../progresso/passagem.ts';
import type { Passagem, Progresso } from '../progresso/progresso.ts';
import { chaveDaPosicao, type FimDeJogo, type Lance } from '../regras/jogo.ts';
import { jogadaComNumero, notacaoPortuguesa } from '../regras/notacao.ts';
import { nomeDuranteOTreino } from '../repertorio/nomes.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import { julgarJogada } from '../treino/juiz.ts';
import type { Escolha } from '../treino/escolha.ts';
import { ErrosDaPartida } from '../treino/erros-da-partida.ts';
import { aberturaDaJogada, partilhaAPosicao } from '../treino/outra-abertura.ts';
import { Partida } from '../treino/partida.ts';
import { pistaDoMotor } from '../treino/pista-do-motor.ts';
import { Treino, type Pista } from '../treino/treino.ts';
import { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { Avaliador } from '../vantagem/avaliador.ts';
import type { Efeito } from '../vantagem/efeito.ts';
import { explicacaoDaPosicao } from '../vantagem/gambito.ts';
import { doLado } from '../vantagem/vantagem.ts';
import { barraDeDesenho } from './barra-desenho.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { detalhesDaLinha, eAgora, emTroca } from './detalhes-da-linha.ts';
import { el } from './dom.ts';
import { escolhaDeElo } from './escolha-de-elo.ts';
import { icone } from './icones.ts';
import { ligarTeclado, listaDeJogadas } from './lista-jogadas.ts';
import { motorDaVantagem, motorDoBot } from './motor-da-app.ts';
import type { Ecra } from './navegacao.ts';
import { painelDaVantagem } from './painel-vantagem.ts';
import { faixaDoPasso, type Passo } from './passo.ts';
import type { Preferencias } from './preferencias.ts';
import { somDoLance, type Sons } from './sons.ts';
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

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** O que dizer de uma jogada fora da linha que não era boa. */
const GRAVIDADE: Partial<Record<Efeito, [nome: string, quanto: string]>> = {
  imprecisa: ['Imprecisa', 'um pouco'],
  erro: ['Erro', 'bastante'],
  'erro-grave': ['Erro grave', 'muito'],
};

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
  /** Só quando faz parte do treino de hoje. */
  passo?: Passo | undefined;
  aoVoltar(): void;
}

export function ecraTreino({
  escolha: { linhas },
  repertorios,
  progresso,
  preferencias,
  sons,
  passo,
  aoVoltar,
}: PedidoDeTreino): Ecra {
  const bot = new BotRepertorio(linhas, Math.random, (l) => progresso.frequencia(l.id));
  let treino = sortearTreino();
  let passagem = new PassagemEmCurso();
  /** Só existe depois de escolheres continuar para lá da linha. */
  let partida: Partida | null = null;
  let errosDaPartida = new ErrosDaPartida(progresso);
  let pistaDaPartida: Required<Pista> | null = null;
  let tabuleiro: Tabuleiro;
  /** Quantas jogadas estão feitas na posição que andas a rever, ou null se vês o jogo. */
  let aRever: number | null = null;
  /** A jogada da pista, para voltar a mostrar a seta quando voltares ao jogo. */
  let setaDaPista: string | null = null;
  let saiu = false;
  let largarTeclado: () => void;
  /** Se só há uma linha para treinar, a próxima é outra vez a mesma. */
  const soUma = linhas().length === 1;
  /** Cancela o que estiver pendente (esperas e contas do motor) quando a situação muda. */
  let tarefa = new AbortController();

  const caixa = el('div', { className: 'tabuleiro' });
  const mensagem = el('p', { className: 'mensagem' });
  mensagem.setAttribute('role', 'status');
  const mensagemDoPassado = el('p', { className: 'mensagem', hidden: true });
  mensagemDoPassado.setAttribute('role', 'status');
  const pista = el('div', { className: 'pista', hidden: true });
  const detalhes = el('div', { className: 'detalhes', hidden: true });
  const jogadas = listaDeJogadas(irPara);
  const nivel = escolhaDeElo(progresso);
  const desenho = barraDeDesenho(() => tabuleiro);
  const avaliacoes = new Avaliacoes();
  const avaliador = new Avaliador(motorDaVantagem.obter, avaliacoes);
  const vantagem = painelDaVantagem(avaliacoes, preferencias.barra, (n) => {
    irPara(n);
    // No telemóvel, o gráfico pode ter empurrado o tabuleiro para fora do ecrã.
    caixa.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });

  const botao = (texto: string, onclick: () => void, className = '') =>
    el('button', { type: 'button', className, onclick }, texto);
  const botaoPista = botao('Pista', () => void mostrarPista());
  const botaoRepetir = botao('Repetir', repetir, 'principal');
  const botaoProxima = passo
    ? botao(passo.ultimo ? 'Acabar' : 'Seguinte', passo.seguinte, 'principal')
    : botao(soUma ? 'Repetir a linha' : 'Próxima linha', novaLinha, 'principal');
  const botaoContinuar = botao('Continuar a partida', continuarPartida);
  const botaoOutra = botao(soUma ? 'Recomeçar' : 'Outra linha', novaLinha);
  const botaoSom = el('button', { type: 'button', className: 'redondo', title: 'Som', onclick: trocarSom });
  botaoSom.setAttribute('aria-label', 'Som');
  const botaoTentar = botao('Tentar outra vez', () => void jogadaDoBot(), 'principal');

  /** O nome da abertura, enquanto a posição também for de outra abertura tua. */
  const qual = el('small', {});
  const nomeDaPosicao = el('span', {});
  const titulo = el('h1', {}, qual, nomeDaPosicao);

  const elemento = el(
    'main',
    { className: 'treino' },
    el('header', {}, botaoVoltar(aoVoltar), titulo, botaoSom),
    el('div', { className: 'mensagens' }, passo && faixaDoPasso(passo), mensagem, mensagemDoPassado),
    el('div', { className: 'mesa' }, caixa, vantagem.barra),
    el(
      'div',
      { className: 'painel' },
      vantagem.faixa,
      vantagem.grafico,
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
    mostrarVantagem();

    mensagem.hidden = aRever !== null;
    mensagemDoPassado.hidden = aRever === null;
    if (aRever === null) return;
    const { ultimo } = vista;
    mensagemDoPassado.replaceChildren(
      el('span', {}, ultimo ? `A ver ${jogadaComNumero(aRever, ultimo.san)}.` : 'A ver a posição inicial.'),
      el('small', {}, 'É só para ver. Volta à última jogada para continuares.'),
    );
  }

  /** A barra e o efeito são sempre da posição que está à vista. */
  function mostrarVantagem(): void {
    const { jogo, linha } = treino;
    const repertorio = repertorios.get(linha.abertura)!;
    const n = aRever ?? jogo.historico.length;
    const minhas = vantagem.mostrar({
      jogo,
      cor: linha.cor,
      n,
      acabou: partida?.estado === 'acabou',
      doRepertorio: (chave, uci) =>
        repertorio.julgar(chave, uci) === 'na-linha' ||
        aberturaDaJogada(repertorios, linha, chave, uci) !== undefined,
      explicar: explicacaoDaPosicao(repertorio, jogo.chaves[n]!, linha.cor),
    });
    if (partida) errosDaPartida.guardar(jogo, minhas);
  }

  /** Só nas partidas livres: as posições das linhas já vêm avaliadas. */
  function avaliarPosicao(): void {
    const { jogo } = treino;
    if (jogo.fim) return;
    const { chave } = jogo;
    const contasFeitas = () => {
      errosDaPartida.confirmar(chave);
      mostrarVantagem();
    };
    avaliador.avaliar(jogo, mostrarVantagem).then(contasFeitas, () => {
      // Sem avaliação joga-se na mesma: só a barra e o efeito é que ficam por mostrar.
      if (!saiu) motorDaVantagem.reiniciar();
    });
  }

  /** Só o nome do que já está no tabuleiro: o da variante escolhida denunciava as jogadas a seguir. */
  function mostrarNome(): void {
    const { jogo, linha } = treino;
    const { abertura, oficial } = linha;
    qual.textContent = oficial && !partida && partilhaAPosicao(repertorios, linha, jogo.chave) ? abertura : '';
    nomeDaPosicao.textContent = oficial ? (nomeDuranteOTreino(jogo.posicoes)?.nome ?? 'Posição inicial') : abertura;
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
    // No treino de hoje, não: uma partida inteira não cabe em 10 minutos.
    botaoContinuar.hidden = estado !== 'fim-da-linha' || jogo.fim !== null || passo !== undefined;
    botaoOutra.hidden = acabou;
    botaoTentar.hidden = true;
    nivel.hidden = estado === 'acabou' || (!partida && botaoContinuar.hidden);
  }

  /** O som de uma jogada acabada de fazer. */
  const soar = (lance: Lance): void => sons.tocar(somDoLance(lance.san));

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
    const { linha } = treino;
    const outra = aberturaDaJogada(repertorios, linha, chaveDaPosicao(fenAntes), lance.uci);
    if (outra) {
      // Não é um erro: é a jogada certa de outra abertura tua.
      const nota = `Agora estás a treinar: ${linha.abertura}. Não conta como erro.`;
      return dizer(`${notacaoPortuguesa(lance.san)} é de outra abertura: ${outra}.`, 'fora', el('small', {}, nota));
    }
    dizer('Saíste da linha.', 'desvio', el('small', {}, 'A ver se a jogada é boa…'));
    try {
      // As contas continuam mesmo que repitas logo, para o erro ficar registado.
      const contas = julgarJogada(motorDoBot.obter(), fenAntes, lance.uci);
      passagem.juntar(contas);
      const juizo = await contas;
      if (sinal.aborted) return;
      avaliacoes.guardar(chaveDaPosicao(fenAntes), { pontos: doLado(juizo.antes, lance.cor) });
      avaliacoes.guardar(treino.jogo.chave, { pontos: doLado(juizo.depois, lance.cor) });
      mostrarVantagem();
      const gravidade = GRAVIDADE[juizo.efeito];
      if (gravidade) {
        sons.tocar('erro');
        dizer(
          `${gravidade[0]}: ${notacaoPortuguesa(lance.san)} piora ${gravidade[1]} a tua posição.`,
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
          el('small', {}, `Repete para treinares a linha${passo ? '' : ', ou continua a partida a partir daqui'}.`),
        );
        botaoContinuar.hidden = treino.jogo.fim !== null || passo !== undefined;
        nivel.hidden = botaoContinuar.hidden;
      }
    } catch {
      motorDoBot.reiniciar();
      if (sinal.aborted) return;
      dizer('Saíste da linha.', 'desvio', el('small', {}, 'Não consegui avaliar a jogada.'));
    }
  }

  function mostrarFimDaLinha(): void {
    const resultado = el('small', {});
    void guardarPassagem(true).then((p) => {
      if (p) resultado.textContent = resumo(p, progresso.estado(treino.linhaFeita.id) === 'sabida');
    });
    sons.tocar('fim');
    dizer('Linha completa!', 'fim', resultado);
    const { linhaFeita } = treino;
    detalhes.replaceChildren(emTroca(linhaFeita) ?? '', eAgora(linhaFeita) ?? '', detalhesDaLinha(linhaFeita));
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
    const { abertura, cor } = treino.linha;
    avancar(`Jogas de ${cor}: ${abertura}.${cor === 'brancas' ? ' Começas tu.' : ''}`);
  }

  // ---------- Partida depois da linha ----------

  function continuarPartida(): void {
    void guardarPassagem(false);
    partida = new Partida(treino.jogo, treino.linha.cor);
    errosDaPartida = new ErrosDaPartida(progresso);
    avancarPartida('A partida continua. É a tua vez.');
  }

  function avancarPartida(textoDaVez: string): void {
    limparPista();
    atualizar();
    avaliarPosicao();
    if (partida!.estado === 'vez-do-bot') void jogadaDoBot();
    else if (partida!.estado === 'vez-do-utilizador') dizer(textoDaVez);
    else mostrarFimDaPartida(partida!.fim!);
  }

  async function jogadaDoBot(): Promise<void> {
    const sinal = novaTarefa();
    atualizar();
    dizer('O bot está a pensar…');
    try {
      const pensar = new Bot(motorDoBot.obter()).pensar(
        treino.jogo,
        nivelDoElo(progresso.elo),
        sinal,
      );
      const [uci] = await Promise.all([pensar, esperar(ESPERA_DO_BOT_MS)]);
      if (sinal.aborted) return;
      const lance = partida!.jogarBot(uci)!;
      soar(lance);
      avancarPartida(`O bot jogou ${notacaoPortuguesa(lance.san)}. É a tua vez.`);
    } catch {
      if (sinal.aborted) return;
      motorDoBot.reiniciar();
      dizer('O bot não conseguiu jogar.', 'desvio');
      botaoTentar.hidden = false;
    }
  }

  function mostrarFimDaPartida(fim: FimDeJogo): void {
    if (fim.vencedor) sons.tocar(fim.vencedor === treino.linha.cor ? 'fim' : 'erro');
    const nota = errosDaPartida.quantos > 0 && el('small', {}, 'Guardei os teus erros em "Os meus erros", no início.');
    if (fim.motivo !== 'mate') dizer(EMPATES[fim.motivo], 'fim', nota || '');
    else if (fim.vencedor === partida!.cor) dizer('Xeque-mate! Ganhaste.', 'fim', nota || '');
    else dizer('Xeque-mate. Desta vez ganhou o bot.', 'desvio', nota || '');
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
          pistaDaPartida = await pistaDoMotor(motorDoBot.obter(), partida.jogo, sinal);
        } catch {
          if (sinal.aborted) return;
          motorDoBot.reiniciar();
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

  async function fechar(): Promise<void> {
    if (saiu) return;
    saiu = true;
    largarTeclado();
    tarefa.abort();
    // Dá tempo a gravar, para o início já mostrar as linhas a rever. Se o motor ainda estiver
    // a fazer contas, não ficas à espera: o erro é gravado quando ele acabar.
    await Promise.race([guardarPassagem(false), esperar(ESPERA_AO_SAIR_MS)]);
    motorDaVantagem.reiniciar(); // Só faz falta durante as partidas: fora delas gastava memória.
    tabuleiro.destruir();
  }

  return {
    elemento,
    fechar,
    // O tabuleiro precisa de já estar na página para saber o seu tamanho.
    iniciar: () => {
      tabuleiro = new Tabuleiro(caixa, treino.linha.cor, {
        aoMover: (de, para) => void aoMover(de, para),
        aoDesenhar: (quantos) => desenho.contar(quantos),
      });
      largarTeclado = ligarTeclado(jogadas);
      mostrarSom();
      motorDoBot.obter(); // Começa já a carregar, para a primeira avaliação ser rápida.
      comecar();
    },
  };
}
