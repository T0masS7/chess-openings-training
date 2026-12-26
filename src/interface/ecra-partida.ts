import { Bot } from '../bot/bot.ts';
import { nivelDoElo } from '../bot/niveis.ts';
import { carregarFeitio, Realista, type Feitio } from '../bot/realista.ts';
import type { Nivel } from '../niveis/niveis.ts';
import { analisarPartida } from '../partidas/analisar.ts';
import type { MeuNivel } from '../partidas/meu-nivel.ts';
import type { MinhasPartidas } from '../partidas/minhas-partidas.ts';
import { juntarSequencias, resumoCurto, type PartidaGuardada, type Resultado } from '../partidas/partida-guardada.ts';
import { Revisao } from '../partidas/revisao.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { avisoPara } from '../praticar/treinador.ts';
import type { FimDeJogo, Jogo, Lance } from '../regras/jogo.ts';
import { jogadaComNumero, notacaoPortuguesa } from '../regras/notacao.ts';
import { ErrosDaPartida } from '../treino/erros-da-partida.ts';
import { Partida, type JogadaTirada } from '../treino/partida.ts';
import { pistaDoMotor } from '../treino/pista-do-motor.ts';
import type { Teoria } from '../treino/teoria.ts';
import type { Pista } from '../treino/treino.ts';
import type { Avaliacoes, Avaliada } from '../vantagem/avaliacoes.ts';
import { Avaliador } from '../vantagem/avaliador.ts';
import { NOMES_DAS_CLASSES } from '../vantagem/classe.ts';
import { jogadasAvaliadas, type JogadaAvaliada } from '../vantagem/efeito.ts';
import { vantagens } from '../vantagem/vantagens.ts';
import type { OQueSeSegue } from './ecra-treino.ts';
import { el, TOQUE_DUPLO_MS } from './dom.ts';
import { escolhaDeElo } from './escolha-de-elo.ts';
import { fimDaPartida, nomeDeRever } from './fim-da-partida.ts';
import { botao, esperar, mesaDeJogo } from './mesa.ts';
import { motorDaVantagem, motorDoBot } from './motor-da-app.ts';
import { comoDeslizar } from './movimento.ts';
import type { Ecra, Pagina } from './navegacao.ts';
import { tentaTuPrimeiro, type Caso, type Sequencias } from './painel-porque.ts';
import { aTua } from './painel-vantagem.ts';
import type { Preferencias } from './preferencias.ts';
import type { Sons } from './sons.ts';

const ESPERA_DO_BOT_MS = 450;
/** Com menos jogadas tuas do que estas, ainda não há partida para resumir. */
const JOGADAS_PARA_RESUMO = 5;
/** Para veres o mate antes de o resumo tapar o tabuleiro. */
const ESPERA_DO_RESUMO_MS = 1500;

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
  /** Onde ficam as partidas contra o bot, para as poderes rever. */
  contraOBot: MinhasPartidas;
  meuNivel: MeuNivel;
  sons: Sons;
  seguinte: OQueSeSegue;
  /** Avisa-te logo a seguir a uma asneira grave, antes de o bot responder. */
  comTreinador?: boolean;
  /** Joga como os jogadores deste nível, em vez de usar a força que escolheste. */
  realista?: Nivel;
  /** A jogada que o bot tem preparada para esta posição, em UCI. Com null, pensa por ele. */
  preparada?(chave: string): string | null;
  /** O que dizer se a tua jogada fechar o caminho para o que escolheste. Ainda a podes mudar. */
  foraDoCaminho?(jogo: Jogo): { texto: string; nota: string } | null;
  /** O que dizer no fim sobre a abertura. Volta a pedir-se quando houver contas novas. */
  noFim?(jogo: Jogo, avaliacoes: Avaliacoes, escondida: (chave: string) => boolean): HTMLElement[];
  /** No fim, outra coisa para jogar além da seguinte. */
  outra?: OQueSeSegue | undefined;
  /** Chama-se de cada vez que a partida acaba: se voltares atrás, pode acabar outra vez. */
  aoAcabar?(resultado: Resultado, comAjuda: boolean): void;
  /** A primeira mensagem, se fores tu a jogar. */
  comeco?: string;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

/** Jogar contra o bot, a partir de uma posição qualquer. */
export function ecraPartida({
  jogo,
  teoria,
  avaliacoes,
  progresso,
  preferencias,
  contraOBot,
  meuNivel,
  sons,
  seguinte,
  comTreinador = false,
  realista,
  preparada,
  foraDoCaminho,
  noFim,
  outra,
  aoAcabar,
  comeco = 'A partida continua. É a tua vez.',
  aoAbrir,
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
  /** Quem te avisou desta jogada: o treinador, ou o caminho para a abertura que escolheste. */
  let avisado: 'treinador' | 'caminho' | null = null;
  /** O bot não conseguiu jogar: podes pedir-lhe outra vez. */
  let falhou = false;
  /** A jogada tua que saiu ao voltares atrás, para te lembrar o que tinhas feito. */
  let tirada: JogadaTirada | null = null;
  /** As tuas jogadas já avaliadas, e a posição que está à vista. */
  let feitas: readonly JogadaAvaliada[] = [];
  let aVer = 0;
  /** As jogadas da linha já vinham feitas: não foste tu que as pensaste. */
  const desde = jogo.historico.length;
  /** Pistas, treinador ou voltar atrás: a partida não diz bem o que jogas sozinho. */
  let comAjuda = comTreinador;
  let desististe = false;
  /** "Perdeste · mate à jogada 31". Vazio a meio do jogo. */
  let comoAcabou = '';
  /** Do princípio ao fim é a mesma partida, mesmo que voltes atrás e a acabes outra vez. */
  let id = '';
  /** Os erros desta partida que já entraram no diário. */
  const contados = new Set<string>();
  /** As contas que o motor ainda está a fazer. */
  const porAcabar = new Set<Promise<unknown>>();
  /** Os erros guardam-se durante a partida, com contas mais fundas do que as do começo do resumo. */
  let aGuardarErros = true;
  const fim = fimDaPartida({
    aoAbrir: encherResumo,
    aoIr(n) {
      mesa.irPara(n);
      mesa.mostrarOTabuleiro('start');
      porqueDa(n);
    },
    aoMudar: () => (mesa.noResumo(fim.aberto), acertarBotoes()),
  });
  /** Vai para dentro do resumo quando ele abre. Antes disso, ou se a partida for curta, está ao lado do tabuleiro. */
  const daAbertura = el('div', { className: 'pista da-abertura', hidden: true });
  const lugarDaAbertura = el('div', { className: 'detalhes' }, daAbertura);
  let feitio: Feitio | null = null;
  /** Os teus erros desta partida, depois de analisada: é aqui que se sabe quais ainda não resolveste. */
  let revisao: Revisao | null = null;
  let analisada: PartidaGuardada | null = null;
  /** Pediste a melhor enquanto o bot pensava: mostra-se quando ele jogar. */
  let pedida: JogadaAvaliada | null = null;
  /** A jogada da pergunta que está à vista. */
  let perguntada: JogadaAvaliada | null = null;
  /** O resumo que está a ser feito. */
  let porFazer = new AbortController();

  const mesa = mesaDeJogo({
    teoria,
    preferencias,
    sons,
    avaliacoes,
    agora: () => ({ jogo, podeMover: partida.estado === 'vez-do-utilizador' && !desististe, acabou: acabou() }),
    aoAvaliar: (minhas) => {
      feitas = minhas;
      if (!porDecidir && aGuardarErros) erros.guardar(jogo, minhas);
      acertarBotoes();
    },
    aoMover: (de, para, promocao) => {
      const sinal = mesa.novaTarefa();
      const { chave } = jogo;
      const lance = partida.jogar(de, para, promocao);
      if (!lance) return atualizar();
      tirada = null;
      mesa.soar(lance);
      const seguir = () => {
        if (comTreinador && !jogo.fim?.vencedor && !teoria.doRepertorio(chave, lance.uci)) void verAntesDeJogar(lance, sinal);
        else avancar('É a tua vez.');
      };
      const aviso = jogo.fim ? null : foraDoCaminho?.(jogo);
      if (aviso) avisarDoCaminho(aviso, seguir);
      else seguir();
    },
    aoVoltar,
    aoVer: (n) => {
      aVer = n;
      fim.marcar(n);
      acertarBotoes();
    },
    comIcone: (n, minhas) => fim.jogada(n) ?? aTua(n, minhas),
    icones: fim.icones,
    explicar: (n) => {
      const lance = jogo.historico[n - 1];
      const jogada = fim.jogada(n);
      if (!lance) return { texto: 'A ver a posição inicial.', nota: 'Usa as setas para andares para a frente.' };
      const qual = jogadaComNumero(n, lance.san);
      const nota = acabou() ? (lance.cor === partida.cor ? 'Jogaste tu.' : 'Jogou o bot.') : 'É só para ver. Volta à última jogada para continuares.';
      return { texto: jogada ? `${NOMES_DAS_CLASSES[jogada.classe][0]}: ${qual}.` : `A ver ${qual}.`, nota };
    },
    porque: { motor: motorDoBot, aoCalcular: guardarSequencias },
    porqueSaiAoAndar: () => avisado === null,
    aoTocarNaJogada: porqueDa,
    aoTocarNoEfeito: (jogada) => {
      if (fim.jogada(jogada.n)) return () => porqueDa(jogada.n);
      if (acabou() || porDecidir || jogada.classe === 'melhor' || jogada.classe === 'teoria') return undefined;
      return () => pedirAMelhor(jogada);
    },
  });
  const avaliador = new Avaliador(motorDaVantagem.obter, mesa.avaliacoes);

  const nivel = escolhaDeElo(progresso);
  const botaoAtras = botao('Voltar atrás', voltarAtras);
  // Deixar a tecla em baixo não pode ir tirando jogadas.
  botaoAtras.onkeydown = (e) => void (e.repeat && e.preventDefault());
  const botaoTentar = botao('Tentar outra vez', () => void jogaOBot(), 'principal');
  const botaoSeguinte = botao(seguinte.nome, seguinte.abrir, 'principal');
  const botaoPista = botao('Pista', () => void mostrarPista());
  const botaoPorque = botao('Mostrar', () => {});
  const botaoAssim = botao('Jogar assim', () => {});
  const botaoAoJogo = botao('Voltar ao jogo', () => {
    // Se uma pista estava a meio, ficou sem efeito: o botão dela volta ao princípio.
    pistaDada = null;
    mesa.novaTarefa();
    atualizar();
  }, 'principal');
  const botaoRever = botao('', () => aoAbrir({ tipo: 'partida', id, erro: 0 }), 'principal');
  const botaoToda = botao('Ver a partida toda', fim.fechar);
  const botaoOutra = outra && botao(outra.nome, outra.abrir);
  const botaoDesistir = botao('Desistir e ver o resumo', desistir);
  /** Durante a partida, sair dela não precisa de estar à mão. */
  const botaoSair = botao(seguinte.nome, seguinte.abrir);
  const saidas = el('div', { className: 'saidas' }, botaoDesistir, botaoSair);
  const elemento = mesa.montar({
    vista: fim.vista,
    noTopo: fim.botaoResumo,
    resumo: lugarDaAbertura,
    depoisDasJogadas: [saidas, nivel],
    botoes: [botaoRever, botaoToda, botaoAtras, botaoAoJogo, botaoTentar, botaoPista, botaoPorque, mesa.botaoDesenhar, ...(botaoOutra ? [botaoOutra] : []), botaoAssim, fim.botaoDoGrupo, botaoSeguinte],
  });

  const acabou = () => desististe || (partida.estado === 'acabou' && !porDecidir);
  const jogadasTuas = () => jogo.historico.slice(desde).filter((l) => l.cor === partida.cor).length;

  function atualizar(): void {
    mesa.atualizar();
    mesa.chamar(teoria.nome(jogo), comoAcabou);
    botaoPista.disabled = partida.estado !== 'vez-do-utilizador';
    botaoPista.textContent = 'Pista';
    acertarBotoes();
    saidas.hidden = acabou();
    nivel.hidden = acabou() || realista !== undefined;
    botaoDesistir.hidden = porDecidir || jogadasTuas() < JOGADAS_PARA_RESUMO;
  }

  /** Nunca são mais de três, e ao lado do tabuleiro o primeiro é sempre o de voltar atrás. */
  function acertarBotoes(): void {
    // No resumo, só os dois grandes.
    const rever = revisao && revisao.porResolver > 0 ? nomeDeRever(revisao) : null;
    botaoRever.textContent = rever;
    botaoRever.hidden = !fim.aberto || !rever;
    botaoToda.hidden = !fim.aberto;
    botaoToda.classList.toggle('principal', !rever);
    if (fim.aberto) {
      for (const b of [botaoAtras, botaoAoJogo, botaoTentar, botaoPista, botaoPorque, mesa.botaoDesenhar, botaoAssim, fim.botaoDoGrupo, botaoSeguinte]) b.hidden = true;
      if (botaoOutra) botaoOutra.hidden = true;
      return;
    }
    botaoAtras.hidden = false;
    const noPassado = aVer < jogo.historico.length;
    botaoAtras.textContent = noPassado ? 'Jogar a partir daqui' : 'Voltar atrás';
    const antes = partida.antesDaTuaUltima(desde);
    botaoAtras.disabled = noPassado ? aVer < desde : antes === null;
    // Só chama a atenção: a resposta não aparece.
    const foiErro = feitas.some((m) => m.n - 1 === antes && (m.efeito === 'erro' || m.efeito === 'erro-grave'));
    botaoAtras.classList.toggle('destaque', !noPassado && (avisado !== null || foiErro));

    const jaAcabou = acabou();
    /** Na última, a "outra" faz mais falta. O "Porquê?" dela abre-se no texto da jogada. */
    const comOutra = jaAcabou && botaoOutra !== undefined && !fim.noGrupo && (!noPassado || !fim.jogada(aVer));
    const comPorque = avisado === 'treinador' || (jaAcabou && !comOutra && fim.jogada(aVer) !== undefined);
    botaoTentar.hidden = !falhou;
    /** Pediste a melhor a meio da partida: enquanto a vês, não se joga. */
    const aExplicar = !jaAcabou && avisado === null && mesa.aDemonstrar();
    botaoAoJogo.hidden = !aExplicar;
    botaoPista.hidden = jaAcabou || avisado !== null || falhou || aExplicar;
    botaoPorque.hidden = !comPorque;
    if (botaoOutra) botaoOutra.hidden = !comOutra;
    mesa.botaoDesenhar.hidden = comPorque || comOutra || aExplicar;
    botaoAssim.hidden = avisado === null;
    fim.botaoDoGrupo.hidden = !jaAcabou || !fim.noGrupo;
    botaoSeguinte.hidden = !jaAcabou || fim.noGrupo;
  }

  function avancar(textoDaVez: string, nota = ''): void {
    pistaDada = null;
    porDecidir = falhou = false;
    avisado = null;
    // O bot pode jogar enquanto lês a pergunta: ela continua lá.
    const pergunta = mesa.porque!.aPerguntar ? perguntada : null;
    perguntada = null;
    mesa.limparPista();
    atualizar();
    avaliarOJogo();
    if (partida.estado === 'vez-do-bot') void jogaOBot();
    else if (partida.estado === 'vez-do-utilizador') mesa.dizer(textoDaVez, 'normal', [oQueTinhas(), nota].filter(Boolean).join(' '));
    else mostrarFim(partida.fim!);
    if (partida.estado === 'vez-do-utilizador') {
      if (pedida) mostrarAMelhor(pedida);
      else if (pergunta) pedirAMelhor(pergunta);
    }
    if (partida.estado !== 'vez-do-bot') pedida = null;
  }

  /** Só aqui: as posições das linhas já vêm avaliadas. */
  function avaliarOJogo(): void {
    if (jogo.fim) return;
    const { chave } = jogo;
    const contas = avaliar(() => erros.confirmar(chave));
    antesDeJogares = contas.catch(() => null);
    contas.catch(() => {
      // Sem avaliação joga-se na mesma: só a barra e o efeito é que ficam por mostrar.
      if (!saiu) motorDaVantagem.reiniciar();
    });
  }

  /** Pede as contas ao motor e deixa a barra à espera delas. `aoAcabar` corre antes de a mesa se redesenhar. */
  function avaliar(aoAcabar = () => {}): Promise<Avaliada> {
    const contas = avaliador.avaliar(jogo, (provisoria) => aMeio(provisoria));
    contas.then(aoAcabar, () => {});
    const aMeio = mesa.aCalcular(jogo.chave, contas);
    porAcabar.add(contas);
    const acabaram = () => void porAcabar.delete(contas);
    contas.then(acabaram, acabaram);
    return contas;
  }

  // ---------- Antes de a tua jogada valer ----------

  /** Escolheste jogar contra uma abertura, e com esta jogada ela já não aparece. */
  function avisarDoCaminho({ texto, nota }: { texto: string; nota: string }, seguir: () => void): void {
    porDecidir = true;
    avisado = 'caminho';
    mesa.limparPista();
    atualizar();
    avaliar().catch(() => {});
    botaoAssim.onclick = seguir;
    mesa.dizer(texto, 'desvio', nota);
  }

  /** A jogada já está no tabuleiro, mas só vale depois de se ver se não é uma asneira. */
  async function verAntesDeJogar(lance: Lance, sinal: AbortSignal): Promise<void> {
    porDecidir = true;
    avisado = null;
    mesa.limparPista();
    atualizar();
    mesa.dizer(`${notacaoPortuguesa(lance.san)}…`, 'normal', 'O treinador está a ver a tua jogada.');
    // Um empate não precisa de contas.
    const contas = jogo.fim ? null : avaliar().catch(() => null);
    const [antes, depois] = await Promise.all([antesDeJogares, contas]);
    if (sinal.aborted) return;
    if (!avisoPara(jogo, lance, antes, depois, partida.cor)) return avancar('É a tua vez.');
    avisos.dados++;
    avisado = 'treinador';
    botaoAssim.onclick = () => avancar('É a tua vez.');
    mesa.mostrarVantagem();
    acertarBotoes();
    sons.tocar('erro');
    mesa.dizer(
      `Espera! Olha bem para ${notacaoPortuguesa(lance.san)}.`,
      'desvio',
      'O que pode o adversário fazer a seguir? Ainda podes mudar.',
    );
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
    const n = jogo.historico.length;
    const lance = jogo.historico[n - 1]!;
    void mesa.porque!.abrir(
      {
        ...doJogo(n),
        jogada: lance.uci,
        classe: aTua(n, feitas)?.classe,
        melhor: antes?.melhor ? [antes.melhor] : [],
        castigo: depois?.melhor ? [depois.melhor] : [],
      },
      mesa.novaTarefa(),
    );
  }

  /** O que é preciso saber da posição de onde se fez a jogada `n`. */
  const doJogo = (n: number) => ({ fen: jogo.vista(n - 1).fen, trocada: jogo.historico[n - 2]?.captura ?? null });

  /** As jogadas a partir de uma posição: as que ficaram guardadas ou, sem elas, só a melhor. */
  function sequenciaEm(n: number): string[] {
    const jaVista = analisada?.analise?.sequencias?.[n];
    const melhor = mesa.avaliacoes.ler(jogo.chaves[n]!)?.melhor;
    return jaVista?.split(' ') ?? (melhor ? [melhor] : []);
  }

  /** O que se passou nesta jogada, tua ou dele, e o que era melhor. */
  function explicar({ n, lance, antes, depois, classe }: JogadaAvaliada): void {
    void mesa.porque!.abrir(
      {
        ...doJogo(n),
        jogada: lance.uci,
        classe,
        melhor: sequenciaEm(n - 1),
        castigo: sequenciaEm(n),
        dele: lance.cor !== partida.cor,
        // A meio da partida, quem fecha é o botão de baixo: está sempre à mão.
        fecha: acabou() ? 'Fechar' : undefined,
        valores: { antes, depois },
        semRespostas: (fen, sequencia) => revisao?.semRespostas(fen, sequencia) ?? [...sequencia],
      },
      mesa.novaTarefa(),
    );
  }

  /** Com a partida acabada e analisada: em qualquer jogada. Nos teus erros por resolver, primeiro tentas tu. */
  function porqueDa(n: number): void {
    const jogada = fim.jogada(n);
    if (!jogada || !revisao) return;
    if (!revisao.respostaEscondida(n)) return explicar(jogada);
    mesa.porque!.perguntar(
      ...tentaTuPrimeiro({
        jogada,
        tentar: () => aoAbrir({ tipo: 'partida', id, erro: n }),
        mostrar() {
          revisao!.desistirDe(n);
          mesa.mostrar();
          explicar(jogada);
        },
      }),
    );
  }

  /** Só conta como ajuda quando a vês: se a partida acabar antes, não contou. */
  function mostrarAMelhor(jogada: JogadaAvaliada): void {
    comAjuda = true;
    explicar(jogada);
  }

  /** A meio da partida, saber qual era a melhor é uma ajuda: pergunta-se antes, da primeira vez. */
  function pedirAMelhor(jogada: JogadaAvaliada): void {
    const mostrar = () => {
      perguntada = null;
      if (partida.estado === 'vez-do-utilizador') return mostrarAMelhor(jogada);
      pedida = jogada;
      mesa.porque!.perguntar('O bot está a pensar. Mostro-te quando ele jogar.');
    };
    if (comAjuda) return mostrar();
    const qual = notacaoPortuguesa(jogada.lance.san);
    perguntada = jogada;
    mesa.porque!.perguntar(`Queres ver a melhor em vez de ${qual}? Conta como ajuda: a partida deixa de contar para as tuas médias.`, {
      nome: 'Ver a melhor',
      aoTocar: mostrar,
    });
  }

  /** As sequências pedidas ficam com a partida, para a próxima vez. */
  function guardarSequencias({ fen }: Caso, novas: Sequencias): void {
    if (!analisada?.analise) return;
    analisada.analise = juntarSequencias(jogo, analisada.analise, fen, novas);
    contraOBot.atualizar(id, { analise: analisada.analise });
  }

  // ---------- Voltar atrás ----------

  let ultimaVolta = -Infinity;

  /** Tira a resposta do bot e a tua última jogada ou, se estás a ver uma jogada antiga, tudo o que veio depois dela. */
  function voltarAtras(): void {
    // O segundo toque de um toque duplo não pode tirar outra jogada.
    const agora = performance.now();
    if (agora - ultimaVolta < TOQUE_DUPLO_MS) return;
    const ate = aVer < jogo.historico.length ? aVer : partida.antesDaTuaUltima(desde);
    if (ate === null || ate < desde) return;
    ultimaVolta = agora;
    recuar(ate);
  }

  /** Fica o jogo com as primeiras `n` jogadas, como se as outras nunca tivessem sido feitas. */
  function recuar(n: number): void {
    guardarOQueFalta();
    const mudaste = avisado === 'treinador';
    if (mudaste) avisos.ouvidos++;
    // Pára o bot, o treinador, a pista e o resumo, se algum estiver a meio.
    mesa.novaTarefa();
    porFazer.abort();
    porFazer = new AbortController();
    comAjuda = true;
    desististe = porDecidir = false;
    comoAcabou = '';
    avisado = null;
    aGuardarErros = true;
    tirada = partida.recuarAte(n);
    revisao = pedida = perguntada = analisada = null;
    fim.limpar();
    lugarDaAbertura.append(daAbertura);
    daAbertura.hidden = true;
    elemento.classList.remove('com-resumo');
    window.scrollTo({ top: 0, behavior: comoDeslizar() });
    if (mudaste) avancar('Boa decisão. Escolhe outra jogada.', 'Vê primeiro que peças tuas podem ser comidas.');
    else avancar('É a tua vez.');
  }

  /** As contas das últimas jogadas podem estar a meio. O erro foi feito, e guarda-se quando elas chegarem. */
  function guardarOQueFalta(): void {
    const feito = jogo.copia();
    // Uma jogada que o treinador ainda não deixou passar não conta.
    if (porDecidir) feito.desfazer();
    // Se o resumo já começou, foi ele que escolheu o que guardar.
    if (!aGuardarErros) return erros.jaVistas(feito);
    if (porAcabar.size === 0) return;
    const { cor, doRepertorio } = teoria;
    void Promise.allSettled([...porAcabar]).then(() =>
      erros.guardar(feito, jogadasAvaliadas(feito, cor, vantagens(feito, mesa.avaliacoes), doRepertorio)),
    );
  }

  /** Só enquanto estás na mesma posição: se o bot respondeu de outra maneira, já não vem a propósito. */
  const oQueTinhas = (): string => (tirada?.chave === jogo.chave ? `Tinhas jogado ${notacaoPortuguesa(tirada.san)}.` : '');

  const oQueAvisou = (): string =>
    avisos.dados > 0
      ? `O treinador avisou-te ${avisos.dados === 1 ? '1 vez' : `${avisos.dados} vezes`} e mudaste ${avisos.ouvidos}. `
      : '';

  async function escolherDoBot(sinal: AbortSignal): Promise<string> {
    const jaSabe = preparada?.(jogo.chave);
    if (jaSabe) return jaSabe;
    if (realista === undefined) return new Bot(motorDoBot.obter()).pensar(jogo, nivelDoElo(progresso.elo), sinal);
    feitio ??= await carregarFeitio(realista);
    return new Realista(motorDoBot.obter(), feitio).pensar(jogo, sinal);
  }

  async function jogaOBot(): Promise<void> {
    const sinal = mesa.novaTarefa();
    falhou = false;
    atualizar();
    mesa.dizer('O bot está a pensar…');
    try {
      const [uci] = await Promise.all([escolherDoBot(sinal), esperar(ESPERA_DO_BOT_MS)]);
      if (sinal.aborted) return;
      const lance = partida.jogarBot(uci)!;
      mesa.soar(lance);
      avancar(`O bot jogou ${notacaoPortuguesa(lance.san)}. É a tua vez.`);
    } catch {
      if (sinal.aborted) return;
      motorDoBot.reiniciar();
      mesa.dizer('O bot não conseguiu jogar.', 'desvio');
      falhou = true;
      acertarBotoes();
    }
  }

  function desistir(): void {
    mesa.novaTarefa();
    desististe = true;
    falhou = false;
    pistaDada = null;
    mesa.limparPista();
    atualizar();
    mostrarFim({ motivo: 'desistencia', vencedor: partida.cor === 'brancas' ? 'pretas' : 'brancas' });
  }

  /** Analisa a partida como as do Chess.com, guarda-a e mostra o resumo. */
  async function resumir(resultado: Resultado): Promise<void> {
    const { signal: sinal } = porFazer;
    const barra = el('progress', { max: 1, value: 0 });
    barra.setAttribute('aria-label', 'Resumo da partida');
    const { avaliacoes: contas } = mesa;
    const esperarPor = (aviso: HTMLElement) => fim.esperar([aviso, daAbertura], { jogo, cor: partida.cor, avaliacoes: contas });
    esperarPor(el('div', { className: 'passo' }, el('small', {}, 'A preparar os números. Demora até 1 minuto.'), barra));
    const quando = Date.now();
    const lances = jogo.historico.map(({ uci }) => uci).join(' ');
    id ||= resumoCurto(`bot ${quando} ${lances}`);
    const guardada: PartidaGuardada = {
      id,
      ...{ quando, cor: partida.cor, resultado, eloDele: realista ?? progresso.elo, lances },
      ...(desde > 0 && { desde }),
      ...(comAjuda && { comAjuda }),
    };
    // Guarda-se já: se saíres agora, podes revê-la depois em "As minhas partidas". Se voltaste atrás, troca a antiga.
    contraOBot.substituir(guardada);
    try {
      await antesDeJogares;
      if (sinal.aborted) return;
      aGuardarErros = false;
      const { doRepertorio } = teoria;
      const aoAvancar = (feito: number) => void (barra.value = feito);
      const analise = await analisarPartida({ motor: motorDoBot.obter, jogo, cor: partida.cor, doRepertorio, avaliacoes: contas, aoAvancar, sinal });
      if (sinal.aborted) return;
      guardada.analise = analise;
      analisada = guardada;
      revisao = new Revisao({ partida: guardada, avaliacoes: contas, doRepertorio, minhas: contraOBot, progresso });
      revisao.guardar(analise, contados);
      elemento.classList.add('com-resumo');
      encherResumo();
      mesa.mostrar();
    } catch {
      if (sinal.aborted) return;
      motorDoBot.reiniciar();
      esperarPor(el('p', { className: 'aviso' }, 'Não consegui fazer o resumo. A partida está em "As minhas partidas".'));
    }
  }

  /** Só há resumo com jogadas que cheguem. Se já lá está, troca-se na mesma: a que voltaste a acabar é que vale. */
  const haResumo = () => jogadasTuas() >= (id ? 1 : JOGADAS_PARA_RESUMO);

  function encherResumo(): void {
    if (!analisada || !revisao) return;
    // Se já resolveste o erro, o cartão pode dizer mais.
    falarDaAbertura();
    const secundario = (nome: string, aoTocar: () => void) => el('button', { type: 'button', onclick: aoTocar }, nome);
    fim.mostrar({
      ...{ partida: analisada, jogo, avaliacoes: mesa.avaliacoes, doRepertorio: teoria.doRepertorio, revisao, meuNivel },
      abertura: daAbertura,
      acoes: [
        secundario(seguinte.nome, seguinte.abrir),
        ...(outra ? [secundario(outra.nome, outra.abrir)] : []),
        ...(partida.antesDaTuaUltima(desde) === null ? [] : [secundario('Voltar atrás e continuar a jogar', () => recuar(partida.antesDaTuaUltima(desde)!))]),
      ],
    });
  }

  /** Abre o resumo daqui a pouco, a não ser que toques em alguma coisa: então ficas onde estás, com o botão "Resumo". */
  function abrirSozinho(sinal: AbortSignal): void {
    const gestos = ['pointerdown', 'keydown', 'wheel'] as const;
    const parar = () => {
      clearTimeout(relogio);
      for (const gesto of gestos) window.removeEventListener(gesto, parar, true);
    };
    const relogio = setTimeout(() => (parar(), fim.abrir()), ESPERA_DO_RESUMO_MS);
    for (const gesto of gestos) window.addEventListener(gesto, parar, { capture: true, passive: true });
    sinal.addEventListener('abort', parar);
  }

  /** Até onde seguiste a abertura, e quem saiu dela. Só mexe no que está à vista se houver alguma coisa nova. */
  function falarDaAbertura(): void {
    if (!noFim) return;
    // Antes de haver contas, qualquer jogada tua ainda pode vir a ser um erro. Sem resumo, não há nada para resolver.
    const novo = noFim(jogo, mesa.avaliacoes, (chave) => (revisao ? revisao.escondidaEm(chave) : haResumo()));
    if (!daAbertura.hidden && novo.map((e) => e.outerHTML).join('') === daAbertura.innerHTML) return;
    daAbertura.replaceChildren(...novo);
    daAbertura.hidden = novo.length === 0;
  }

  function mostrarFim({ motivo, vencedor }: Omit<FimDeJogo, 'motivo'> & { motivo: FimDeJogo['motivo'] | 'desistencia' }): void {
    const resultado: Resultado = !vencedor ? 'empatei' : vencedor === partida.cor ? 'ganhei' : 'perdi';
    const como = motivo === 'desistencia' ? 'Desististe' : { ganhei: 'Ganhaste · mate', perdi: 'Perdeste · mate', empatei: 'Empate' }[resultado];
    comoAcabou = `${como} à jogada ${Math.ceil(jogo.historico.length / 2)}`;
    mesa.chamar(teoria.nome(jogo), comoAcabou);
    aoAcabar?.(resultado, comAjuda);
    falarDaAbertura();
    const { signal: sinal } = porFazer;
    // As contas das últimas jogadas podem ainda estar a chegar.
    if (porAcabar.size > 0) void Promise.allSettled([...porAcabar]).then(() => !sinal.aborted && falarDaAbertura());
    if (haResumo()) {
      void resumir(resultado);
      // Quem desiste já pediu para o ver.
      if (motivo === 'desistencia') fim.abrir();
      else abrirSozinho(sinal);
    }
    botaoPorque.textContent = 'Porquê?';
    botaoPorque.disabled = false;
    botaoPorque.onclick = () => porqueDa(aVer);
    if (vencedor) sons.tocar(vencedor === partida.cor ? 'fim' : 'erro');
    const nota = oQueAvisou() + (erros.quantos > 0 ? 'Guardei os teus erros. Estão em Praticar, "Os meus erros".' : '');
    if (motivo === 'desistencia') mesa.dizer('Desististe. Vê como jogaste.', 'fim', nota);
    else if (motivo !== 'mate') mesa.dizer(EMPATES[motivo], 'fim', nota);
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
    comAjuda = true;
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
      porFazer.abort();
      motorDaVantagem.reiniciar(); // Só faz falta durante as partidas: fora delas gastava memória.
    },
  };
}
