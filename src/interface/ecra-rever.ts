import { analisarPartida, jogoDe, reporAnalise } from '../partidas/analisar.ts';
import type { MeuNivel } from '../partidas/meu-nivel.ts';
import type { MinhasPartidas } from '../partidas/minhas-partidas.ts';
import { juntarSequencias, type PartidaGuardada } from '../partidas/partida-guardada.ts';
import { jogadasDoResumo } from '../partidas/resumo.ts';
import { Revisao } from '../partidas/revisao.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { jogadaComNumero, notacaoPortuguesa } from '../regras/notacao.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import { origemDaLinha } from '../treino/escolha.ts';
import { pistaDoMotor } from '../treino/pista-do-motor.ts';
import { teoriaLivre } from '../treino/teoria.ts';
import { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { Avaliador } from '../vantagem/avaliador.ts';
import { A_MELHORAR, NOMES_DAS_CLASSES } from '../vantagem/classe.ts';
import type { JogadaAvaliada } from '../vantagem/efeito.ts';
import { juntar } from './cartoes.ts';
import { el } from './dom.ts';
import { explicarSaida } from './explicar-saida.ts';
import { fimDaPartida, iconesDaLista, nomeDeRever } from './fim-da-partida.ts';
import type { SinaisDaLista } from './lista-jogadas.ts';
import { diaDaPartida, nomeDaPartida, RESULTADO } from './ecra-partidas.ts';
import { botao, mesaDeJogo } from './mesa.ts';
import { motorDoBot } from './motor-da-app.ts';
import { comoDeslizar } from './movimento.ts';
import type { Ecra, Pagina } from './navegacao.ts';
import { tentaTuPrimeiro, type Caso, type Sequencias } from './painel-porque.ts';
import { aTua } from './painel-vantagem.ts';
import type { Preferencias } from './preferencias.ts';
import type { Sons } from './sons.ts';

export interface PedidoDeRever {
  partida: PartidaGuardada;
  /** Começa por este erro teu, se ainda não o resolveste. Com 0, pelo primeiro que falta. */
  erro?: number | undefined;
  minhas: MinhasPartidas;
  meuNivel: MeuNivel;
  /** As aberturas ligadas, no teu nível: é com elas que se vê onde saíste. */
  ligadas: ReadonlyMap<string, Repertorio>;
  /** Todas, por inteiro: uma jogada de teoria nunca é um erro. */
  todas: ReadonlyMap<string, Repertorio>;
  progresso: Progresso;
  preferencias: Preferencias;
  sons: Sons;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

/**
 * Rever uma partida tua. Enquanto o motor a vê, diz onde saíste do repertório. Depois abre o resumo, e é dele que se vai
 * aos teus erros, um a um, até achares uma jogada melhor, ou à partida toda.
 */
export function ecraRever(pedido: PedidoDeRever): Ecra {
  const { partida, erro: porOnde, minhas, meuNivel, ligadas, todas, progresso, preferencias, sons, aoAbrir, aoVoltar } = pedido;
  const { cor } = partida;
  const inteira = jogoDe(partida);
  const teoria = teoriaLivre(todas, cor);
  const { doRepertorio } = teoria;
  const avaliacoes = partida.analise ? reporAnalise(inteira, partida.analise) : new Avaliacoes();
  const explicarASaida = (escondida: (chave: string) => boolean) => explicarSaida({ jogo: inteira, cor, ligadas, todas, progresso, escondida });
  // Antes de haver contas, qualquer jogada tua ainda pode vir a ser um erro: a da linha só se diz no resumo.
  const ateOnde = explicarASaida(() => true);
  const { saida } = ateOnde;
  const ateASaida = saida ? jogoDe({ lances: primeiras(saida.n + (saida.lance ? 1 : 0)) }) : inteira;

  let onde: 'saida' | 'erros' | 'fim' = 'saida';
  let revisao: Revisao | null = null;
  /** Só depois de a tua tentativa estar avaliada é que se mostra o que ela vale. */
  let aProcurar = false;
  /** A posição que está à vista. */
  let aVer = 0;
  /** O que dizer por cima do resumo, da próxima vez que ele abrir. */
  let recado: string | undefined;
  const fim = fimDaPartida({
    aoAbrir: encherResumo,
    aoIr(n) {
      mesa.irPara(n);
      mesa.mostrarOTabuleiro('start');
      porqueDa(n);
    },
    aoMudar: () => (mesa.noResumo(fim.aberto), acertarBotoes()),
  });
  let todasAsJogadas: readonly JogadaAvaliada[] | null = null;

  const mesa = mesaDeJogo({
    teoria,
    preferencias,
    sons,
    avaliacoes,
    agora: () => {
      if (onde === 'erros') return { jogo: revisao!.jogo, podeMover: !revisao!.tentativa };
      if (onde === 'fim') return { jogo: inteira, podeMover: false, acabou: true };
      return { jogo: ateASaida, podeMover: false, ultimaErrada: saida?.quem === 'tu' };
    },
    aoMover: (de, para, promocao) => {
      const lance = revisao?.tentar(de, para, promocao);
      if (!lance) return mesa.mostrar();
      mesa.soar(lance);
      void avaliar();
    },
    aoVoltar,
    explicar: (n) => explicarJogada(n),
    comIcone: (n, minhas) => qualTemIcone(n, minhas),
    icones: () => (onde === 'fim' ? fim.icones() : onde === 'erros' ? dosResolvidos() : new Map()),
    aoVer: (n) => {
      aVer = n;
      fim.marcar(n);
      if (onde === 'fim') acertarBotoes();
    },
    porque: { motor: motorDoBot, aoCalcular: guardarSequencias },
    porqueSaiAoAndar: () => onde === 'fim',
    aoTocarNaJogada: porqueDa,
    aoTocarNoEfeito: ({ n }) => (onde === 'fim' && fim.jogada(n) ? () => porqueDa(n) : undefined),
  });
  const avaliador = new Avaliador(motorDoBot.obter, avaliacoes);

  // ---------- Os botões ----------

  const treinarALinha = () => {
    if (saida) aoAbrir({ tipo: 'linha', origem: origemDaLinha(saida.linha) });
  };
  const botaoTreinar = botao('Treinar esta linha', treinarALinha);
  /** Enquanto o motor não acaba, diz o que vem aí. Se ele falhar, serve para tentar outra vez. */
  const botaoAnalise = botao('Ver o resumo', () => {}, 'principal');
  const botaoErros = botao('', reverErros, 'principal');
  const botaoToda = botao('Ver a partida toda', fim.fechar);
  const botaoOutraVez = botao('Tentar outra vez', repetir, 'principal');
  const botaoPista = botao('Pista', () => void mostrarPista());
  const botaoMostrar = botao('Mostrar', mostrarSolucao);
  const botaoPorque = botao('Porquê?', () => porqueDa(aVer));
  const botaoSeguinte = botao('Seguinte', seguinte, 'principal');
  const botoes = [
    ...[botaoErros, botaoToda, botaoAnalise, botaoTreinar, botaoOutraVez, botaoPista, botaoMostrar, mesa.botaoDesenhar, botaoSeguinte],
    ...[botaoPorque, fim.botaoDoGrupo],
  ];
  const mostrarBotoes = (...quais: HTMLButtonElement[]) => botoes.forEach((b) => (b.hidden = !quais.includes(b)));

  /** No resumo, os dois grandes. Na partida toda, o "Porquê?" e o caminho de volta. */
  function acertarBotoes(): void {
    if (!fim.aberto && onde !== 'fim') return;
    const rever = revisao && nomeDeRever(revisao);
    botaoErros.textContent = rever;
    botaoToda.classList.toggle('principal', !rever);
    if (fim.aberto) mostrarBotoes(...(rever ? [botaoErros] : []), botaoToda);
    else mostrarBotoes(...(fim.jogada(aVer) ? [botaoPorque] : []), fim.botaoDoGrupo);
  }

  const barra = el('progress', { max: 1, value: 0 });
  barra.setAttribute('aria-label', 'Análise da partida');
  const analise = el('div', { className: 'passo', hidden: true }, el('small', {}, 'A procurar os teus erros. Demora até 1 minuto: não saias desta página.'), barra);

  const elemento = mesa.montar({ vista: fim.vista, noTopo: fim.botaoResumo, topo: [analise], botoes });

  function primeiras(n: number): string {
    return partida.lances.split(' ').slice(0, n).join(' ');
  }

  function mostrar(): void {
    elemento.classList.toggle('a-procurar', aProcurar);
    mesa.atualizar();
  }

  // ---------- 1. Onde saíste do repertório ----------

  function abrirSaida(): void {
    onde = 'saida';
    mesa.limparPista();
    mostrar();
    const { texto, nota, tom } = ateOnde;
    mesa.dizer(texto, tom, nota);
    mostrarBotoes(botaoAnalise, ...(saida ? [botaoTreinar] : []));
  }

  /** O motor vê a partida toda enquanto lês onde saíste. */
  async function analisar(): Promise<void> {
    const sinal = mesa.novaTarefa();
    analise.hidden = false;
    botaoAnalise.disabled = true;
    botaoAnalise.textContent = 'Ver o resumo';
    try {
      const contas = await analisarPartida({
        motor: motorDoBot.obter,
        jogo: inteira,
        cor,
        doRepertorio,
        avaliacoes,
        aoAvancar: (feito) => (barra.value = feito),
        sinal,
      });
      if (sinal.aborted) return;
      revisao = criarRevisao();
      revisao.guardar(contas);
      partida.analise = contas;
      analise.hidden = true;
      fim.abrir();
    } catch {
      if (sinal.aborted) return;
      motorDoBot.reiniciar();
      mesa.dizer('Não consegui analisar a partida.', 'desvio');
      analise.hidden = true;
      botaoAnalise.disabled = false;
      botaoAnalise.textContent = 'Tentar outra vez';
      botaoAnalise.onclick = () => {
        abrirSaida();
        void analisar();
      };
    }
  }

  const criarRevisao = () => new Revisao({ partida, avaliacoes, doRepertorio, minhas, progresso });

  // ---------- 2. O resumo ----------

  /** O resumo pode abrir a meio de um erro: o tabuleiro fica logo na partida toda. */
  function encherResumo(): void {
    mesa.novaTarefa();
    onde = 'fim';
    aProcurar = false;
    elemento.classList.add('com-resumo');
    const boa = revisao!.erros.length === 0 ? 'Não encontrei erros a sério. Boa partida!' : undefined;
    fim.mostrar({ ...{ partida, jogo: inteira, avaliacoes, doRepertorio, revisao: revisao!, meuNivel }, recado: recado ?? boa, abertura: aAbertura() });
    recado = undefined;
    mesa.limparPista();
    mostrar();
    dizerDaPartidaToda();
  }

  /** Onde saíste do repertório: já não há um ecrã só para isso. */
  function aAbertura(): HTMLElement {
    const { texto, nota } = explicarASaida((chave) => revisao!.escondidaEm(chave));
    return el(
      'div',
      { className: 'pista da-abertura' },
      el('p', {}, el('strong', {}, texto)),
      nota && el('p', { className: 'nota' }, nota),
      saida && el('button', { type: 'button', onclick: treinarALinha }, 'Treinar esta linha'),
    );
  }

  /** Continua no erro em que ias, ou começa outra vez se já os viste todos. */
  function reverErros(): void {
    const { porResolver, erro } = revisao!;
    if (porResolver === 0) revisao!.recomecar();
    else if (!erro || !revisao!.respostaEscondida(erro.n)) revisao!.seguinte();
    else revisao!.repetir();
    abrirErro();
  }

  // ---------- 3. Os teus erros, um a um ----------

  function abrirErro(): void {
    onde = 'erros';
    if (fim.aberto) fim.fechar();
    elemento.classList.remove('com-resumo');
    mesa.limparPista();
    perguntar();
  }

  function perguntar(): void {
    const { erro, erros, atual } = revisao!;
    aProcurar = true;
    mostrar();
    mesa.dizer(
      `Aqui jogaste ${jogadaComNumero(erro!.n, erro!.lance.san)}. Encontra melhor.`,
      'normal',
      `Erro ${atual + 1} de ${erros.length}. Vale qualquer jogada boa.`,
    );
    // Uma pista que estava a ser calculada fica sem efeito quando jogas.
    botaoPista.disabled = false;
    mostrarBotoes(botaoPista, botaoMostrar, mesa.botaoDesenhar);
  }

  async function avaliar(): Promise<void> {
    const sinal = mesa.novaTarefa();
    const { jogo, tentativa, erro } = revisao!;
    const jogada = notacaoPortuguesa(tentativa!.san);
    mesa.apontar(null);
    mostrar();
    mostrarBotoes();
    if (tentativa!.uci === erro!.lance.uci) return falhou(`${jogada} foi o que jogaste na partida.`, 'Procura outra.');
    mesa.dizer(`${jogada}…`, 'normal', 'A ver se a jogada é boa.');
    try {
      if (!jogo.fim) {
        const contas = avaliador.avaliar(jogo, (provisoria) => aMeio(provisoria));
        const aMeio = mesa.aCalcular(jogo.chave, contas);
        await contas;
      }
      if (sinal.aborted) return;
    } catch {
      if (sinal.aborted) return;
      motorDoBot.reiniciar();
      repetir();
      return mesa.dizer('Não consegui avaliar a jogada. Tenta outra vez.', 'desvio');
    }
    aProcurar = false;
    mostrar();
    if (revisao!.serve) return acertou(jogada);
    const resposta = avaliacoes.ler(jogo.chave)?.melhor;
    const dele = jogo.possiveis.find(({ uci }) => uci === resposta);
    falhou(`Ainda não é ${jogada}.`, dele ? `Ele pode responder ${notacaoPortuguesa(dele.san)}.` : 'Tenta outra vez.');
  }

  function falhou(texto: string, nota: string): void {
    revisao!.comAjuda = true;
    sons.tocar('erro');
    mesa.dizer(texto, 'desvio', nota);
    mostrarBotoes(botaoOutraVez, botaoMostrar);
  }

  function acertou(jogada: string): void {
    revisao!.acertar();
    sons.tocar('fim');
    mesa.dizer(`Isso mesmo! ${jogada} é melhor.`, 'certo');
    resolvido();
  }

  /** Desistir desta: vês a resposta, e conta como ajuda. */
  function mostrarSolucao(): void {
    mesa.novaTarefa();
    revisao!.desistirDe(revisao!.erro!.n);
    aProcurar = false;
    mesa.limparPista();
    mostrar();
    mesa.dizer('Aqui está a resposta.', 'normal', 'Conta como ajuda: este erro volta mais cedo.');
    resolvido();
  }

  /** O erro está visto: explica-o e deixa passar ao seguinte. */
  function resolvido(): void {
    explicar(revisao!.erro!);
    botaoSeguinte.textContent = revisao!.eOUltimo ? 'Ver o resumo' : 'Seguinte';
    mostrarBotoes(botaoSeguinte);
  }

  /** As jogadas a partir de uma posição da partida: as que ficaram guardadas, ou só a melhor. */
  function sequenciaEm(n: number): string[] {
    const guardada = partida.analise?.sequencias?.[n];
    const melhor = avaliacoes.ler(inteira.chaves[n]!)?.melhor;
    return guardada?.split(' ') ?? (melhor ? [melhor] : []);
  }

  /** Na partida toda, o que se diz de cada jogada, tua ou dele. Nos teus erros por resolver, primeiro tentas tu. */
  function porqueDa(n: number): void {
    const jogada = onde === 'fim' ? fim.jogada(n) : undefined;
    if (!jogada) return;
    if (!revisao!.respostaEscondida(n)) return explicar(jogada);
    mesa.porque!.perguntar(
      ...tentaTuPrimeiro({
        jogada,
        tentar() {
          revisao!.irAoErro(n);
          abrirErro();
        },
        mostrar() {
          revisao!.desistirDe(n);
          mesa.mostrar();
          explicar(jogada);
        },
      }),
    );
  }

  /** O que se passou nesta jogada da partida, e o que era melhor. */
  function explicar(jogada: JogadaAvaliada): void {
    const { n, lance, antes, depois } = jogada;
    const sinal = mesa.novaTarefa();
    void mesa.porque!.abrir(
      {
        fen: inteira.vista(n - 1).fen,
        jogada: lance.uci,
        classe: noResumo(jogada).classe,
        castigo: sequenciaEm(n),
        melhor: sequenciaEm(n - 1),
        trocada: inteira.historico[n - 2]?.captura ?? null,
        dele: lance.cor !== cor,
        fecha: onde === 'fim' ? 'Fechar' : undefined,
        valores: { antes, depois },
        semRespostas: (fen, sequencia) => revisao!.semRespostas(fen, sequencia),
      },
      sinal,
    );
  }

  /** Numa partida já analisada, as sequências só se calculam quando as pedes. Ficam para a próxima vez. */
  function guardarSequencias({ fen }: Caso, novas: Sequencias): void {
    if (!partida.analise) return;
    partida.analise = juntarSequencias(inteira, partida.analise, fen, novas);
    minhas.atualizar(partida.id, { analise: partida.analise });
  }

  /** A mesma jogada, com a classe que tem no resumo: só ele sabe se foi uma oportunidade perdida. */
  function noResumo(erro: JogadaAvaliada): JogadaAvaliada {
    todasAsJogadas ??= jogadasDoResumo({ jogo: inteira, cor, avaliacoes, doRepertorio, desde: partida.desde });
    return todasAsJogadas.find(({ n }) => n === erro.n) ?? erro;
  }

  /** Enquanto procuras, só se vê o ícone da jogada que fizeste na partida. */
  function qualTemIcone(n: number, minhas: readonly JogadaAvaliada[]): JogadaAvaliada | undefined {
    if (onde === 'fim') return fim.jogada(n);
    if (!aProcurar) return aTua(n, minhas);
    const { erro, tentativa } = revisao!;
    return erro && !tentativa && n === erro.n - 1 ? noResumo(erro) : undefined;
  }

  /** Os ícones na lista dos erros que já resolveste. O que tens à frente, e os que faltam, ainda não se marcam. */
  function dosResolvidos(): SinaisDaLista {
    const { erros, atual } = revisao!;
    return iconesDaLista(erros.slice(0, atual).map(noResumo));
  }

  function repetir(): void {
    revisao!.repetir();
    perguntar();
  }

  function seguinte(): void {
    revisao!.seguinte();
    window.scrollTo({ top: 0, behavior: comoDeslizar() });
    if (!revisao!.acabou) return abrirErro();
    recado = comoFoi();
    fim.abrir();
  }

  /** O que dizer ao acabares de rever. */
  function comoFoi(): string {
    const { erros, aPrimeira, piores } = revisao!;
    const quais = erros.length === 1 ? 'Volta' : piores === 1 ? 'O pior volta' : 'Os piores voltam';
    return [
      `Partida revista: ${erros.length === 1 ? '1 erro' : `${erros.length} erros`}.`,
      aPrimeira > 0 && `Achaste ${aPrimeira} à primeira.`,
      piores > 0 && `${quais} noutro dia, em "Os meus erros".`,
    ].filter(Boolean).join(' ');
  }

  /** Só a ideia. A jogada vê-se em "Mostrar". */
  async function mostrarPista(): Promise<void> {
    revisao!.comAjuda = true;
    const sinal = mesa.novaTarefa();
    botaoPista.disabled = true;
    try {
      const { ideia } = await pistaDoMotor(motorDoBot.obter(), revisao!.jogo, sinal);
      mesa.mostrarPista(ideia);
    } catch {
      if (sinal.aborted) return;
      motorDoBot.reiniciar();
      botaoPista.disabled = false;
      mesa.dizer('Não consegui calcular uma pista.', 'desvio');
    }
  }

  // ---------- 4. A partida toda ----------

  function dizerDaPartidaToda(): void {
    const { porResolver } = revisao!;
    const faltam = porResolver === 0 ? '' : ` Ainda tens ${porResolver === 1 ? '1 erro' : `${porResolver} erros`} por resolver.`;
    mesa.dizer('A partida toda.', 'fim', `Toca numa jogada para saberes porquê.${faltam}`);
  }

  function explicarJogada(n: number): { texto: string; nota: string } {
    const jogo = onde === 'fim' ? inteira : onde === 'erros' ? revisao!.jogo : ateASaida;
    const lance = jogo.historico[n - 1];
    if (!lance) return { texto: 'A ver a posição inicial.', nota: 'Usa as setas para andares para a frente.' };
    const jogada = jogadaComNumero(n, lance.san);
    const vista = onde === 'fim' ? fim.jogada(n) : undefined;
    const quem = lance.cor === cor ? 'Jogaste tu.' : 'Jogou ele.';
    if (!vista) return { texto: `A ver ${jogada}.`, nota: quem };
    const texto = `${NOMES_DAS_CLASSES[vista.classe][0]}: ${jogada}.`;
    if (!A_MELHORAR.includes(vista.classe)) return { texto, nota: quem };
    if (revisao!.respostaEscondida(n)) return { texto, nota: 'Havia melhor. Toca em "Porquê?" para tentares tu.' };
    // A mesma posição pode ter voltado, e lá ser um erro por resolver.
    if (revisao!.escondidaEm(inteira.chaves[n - 1]!)) return { texto, nota: quem };
    const melhor = avaliacoes.ler(inteira.chaves[n - 1]!)?.melhor;
    const boa = melhor && jogoDe({ lances: `${primeiras(n - 1)} ${melhor}`.trim() }).historico[n - 1];
    return { texto, nota: boa ? `Melhor era ${notacaoPortuguesa(boa.san)}.` : quem };
  }

  return {
    elemento,
    iniciar: () => {
      mesa.iniciar();
      mesa.chamar(nomeDaPartida(partida), juntar(`${RESULTADO[partida.resultado]} de ${cor}`, diaDaPartida(partida)));
      if (!partida.analise) {
        abrirSaida();
        return void analisar();
      }
      revisao = criarRevisao();
      if (porOnde && revisao.respostaEscondida(porOnde)) revisao.irAoErro(porOnde);
      fim.abrir();
      if (porOnde !== undefined && revisao.porResolver > 0) abrirErro();
    },
    fechar: () => void mesa.fechar(),
  };
}
