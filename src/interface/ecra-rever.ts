import { analisarPartida, jogoDe, reporAnalise } from '../partidas/analisar.ts';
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
import { fimDaPartida, iconesDaLista } from './fim-da-partida.ts';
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
 * Rever uma partida tua: primeiro, onde saíste do repertório; depois, os teus erros, um a um, até
 * achares uma jogada melhor; no fim, o gráfico da partida inteira.
 */
export function ecraRever(pedido: PedidoDeRever): Ecra {
  const { partida, erro: porOnde, minhas, ligadas, todas, progresso, preferencias, sons, aoAbrir, aoVoltar } = pedido;
  const { cor } = partida;
  const inteira = jogoDe(partida);
  const teoria = teoriaLivre(todas, cor);
  const { doRepertorio } = teoria;
  const avaliacoes = partida.analise ? reporAnalise(inteira, partida.analise) : new Avaliacoes();
  const ateOnde = explicarSaida({ jogo: inteira, cor, ligadas, todas, progresso });
  const { saida } = ateOnde;
  const ateASaida = saida ? jogoDe({ lances: primeiras(saida.n + (saida.lance ? 1 : 0)) }) : inteira;

  let onde: 'saida' | 'erros' | 'fim' = 'saida';
  let revisao: Revisao | null = null;
  /** Só depois de a tua tentativa estar avaliada é que se mostra o que ela vale. */
  let aProcurar = false;
  /** A posição que está à vista. */
  let aVer = 0;
  const fim = fimDaPartida();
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
      botaoPorque.hidden = onde !== 'fim' || !fim.jogada(n);
      fim.marcar(n);
    },
    porque: { motor: motorDoBot, aoCalcular: guardarSequencias },
    porqueSaiAoAndar: () => onde === 'fim',
    aoTocarNaJogada: porqueDa,
    aoTocarNoEfeito: ({ n }) => (onde === 'fim' && fim.jogada(n) ? () => porqueDa(n) : undefined),
  });
  const avaliador = new Avaliador(motorDoBot.obter, avaliacoes);

  // ---------- Os botões ----------

  const botaoTreinar = botao('Treinar esta linha', () => {
    if (saida) aoAbrir({ tipo: 'linha', origem: origemDaLinha(saida.linha) });
  });
  const botaoErros = botao('Ver os meus erros', comecarErros, 'principal');
  const botaoOutraVez = botao('Tentar outra vez', repetir, 'principal');
  const botaoPista = botao('Pista', () => void mostrarPista());
  const botaoMostrar = botao('Mostrar', mostrarSolucao);
  const botaoPorque = botao('Porquê?', () => porqueDa(aVer));
  const botaoSeguinte = botao('Seguinte', seguinte, 'principal');
  const botaoVoltarAsPartidas = botao('Voltar às partidas', aoVoltar, 'principal');
  const botaoRever = botao('Rever outra vez', () => {
    revisao!.recomecar();
    abrirErro();
  });
  const botoes = [
    ...[botaoErros, botaoTreinar, botaoOutraVez, botaoPista, botaoMostrar, mesa.botaoDesenhar, botaoSeguinte],
    ...[botaoPorque, botaoVoltarAsPartidas, botaoRever],
  ];
  const mostrarBotoes = (...quais: HTMLButtonElement[]) => botoes.forEach((b) => (b.hidden = !quais.includes(b)));

  const barra = el('progress', { max: 1, value: 0 });
  barra.setAttribute('aria-label', 'Análise da partida');
  const analise = el('div', { className: 'passo', hidden: true }, el('small', {}, 'A procurar os teus erros. Demora até 1 minuto: não saias desta página.'), barra);

  const elemento = mesa.montar({ topo: [analise], resumo: fim.elemento, botoes });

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
    mostrarBotoes(botaoErros, ...(saida ? [botaoTreinar] : []));
  }

  /** O motor vê a partida toda enquanto lês onde saíste. */
  async function analisar(): Promise<void> {
    const sinal = mesa.novaTarefa();
    analise.hidden = false;
    botaoErros.disabled = true;
    botaoErros.textContent = 'Ver os meus erros';
    botaoErros.onclick = comecarErros;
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
      mesa.mostrar();
    } catch {
      if (sinal.aborted) return;
      motorDoBot.reiniciar();
      mesa.dizer('Não consegui analisar a partida.', 'desvio');
      botaoErros.textContent = 'Tentar outra vez';
      botaoErros.onclick = () => {
        abrirSaida();
        void analisar();
      };
    }
    analise.hidden = true;
    botaoErros.disabled = false;
  }

  const criarRevisao = () => new Revisao({ partida, avaliacoes, doRepertorio, minhas, progresso });

  function comecarErros(): void {
    if (revisao!.acabou) abrirFim();
    else abrirErro();
  }

  // ---------- 2. Os teus erros, um a um ----------

  function abrirErro(): void {
    onde = 'erros';
    elemento.classList.remove('com-resumo');
    fim.esconder();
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
    const { erro, erros, atual } = revisao!;
    explicar(erro!);
    botaoSeguinte.textContent = atual === erros.length - 1 ? 'Ver a partida toda' : 'Seguinte';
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
    if (revisao!.acabou) abrirFim();
    else abrirErro();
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

  // ---------- 3. A partida toda ----------

  function abrirFim(): void {
    onde = 'fim';
    aProcurar = false;
    elemento.classList.add('com-resumo');
    fim.mostrar({
      ...{ partida, jogo: inteira, avaliacoes, doRepertorio, revisao: revisao!, todas: minhas.todas },
      aoIr: (n) => {
        mesa.irPara(n);
        mesa.mostrarOTabuleiro('start');
      },
    });
    mesa.limparPista();
    mostrar();
    const { erros, aPrimeira, piores } = revisao!;
    if (erros.length === 0) mesa.dizer('Não encontrei erros a sério. Boa partida!', 'fim');
    else {
      const quantos = erros.length === 1 ? '1 erro' : `${erros.length} erros`;
      const perdidas = erros.filter(({ n }) => fim.jogada(n)?.classe === 'oportunidade').length;
      const destes = perdidas === 0 ? '' : perdidas === 1 ? '1 foi uma oportunidade perdida. ' : `${perdidas} foram oportunidades perdidas. `;
      const certos = aPrimeira > 0 ? ` Desta vez achaste ${aPrimeira} à primeira.` : '';
      const quais = erros.length === 1 ? 'Volta' : piores === 1 ? 'O pior volta' : 'Os piores voltam';
      const voltam = piores > 0 ? `${quais} noutro dia, em "Os meus erros".` : '';
      mesa.dizer(`Partida revista: ${quantos}.`, 'fim', `${destes}${voltam}${certos}`.trim());
    }
    mostrarBotoes(botaoVoltarAsPartidas, ...(erros.length > 0 ? [botaoRever] : []), ...(fim.jogada(aVer) ? [botaoPorque] : []));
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
      if (porOnde !== undefined && revisao.porResolver > 0) abrirErro();
      else if (revisao.acabou && revisao.erros.length > 0) abrirFim();
      else if (revisao.atual > 0) abrirErro();
      else abrirSaida();
    },
    fechar: () => void mesa.fechar(),
  };
}
