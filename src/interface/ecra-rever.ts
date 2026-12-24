import { analisarPartida, jogoDe, reporAnalise } from '../partidas/analisar.ts';
import type { MinhasPartidas } from '../partidas/minhas-partidas.ts';
import type { PartidaGuardada } from '../partidas/partida-guardada.ts';
import { Revisao } from '../partidas/revisao.ts';
import { ondeHaResposta, saidaDoRepertorio, type Saida } from '../partidas/saida.ts';
import { NIVEL_DE_ORIGEM } from '../niveis/niveis.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { jogadaComNumero, notacaoPortuguesa } from '../regras/notacao.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import { origemDaLinha } from '../treino/escolha.ts';
import { pistaDoMotor } from '../treino/pista-do-motor.ts';
import { teoriaLivre } from '../treino/teoria.ts';
import { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { Avaliador } from '../vantagem/avaliador.ts';
import { classeDe, NOMES_DAS_CLASSES } from '../vantagem/classe.ts';
import type { JogadaAvaliada } from '../vantagem/efeito.ts';
import { escreverComLado } from '../vantagem/vantagem.ts';
import { juntar } from './cartoes.ts';
import { el } from './dom.ts';
import { fimDaPartida } from './fim-da-partida.ts';
import { diaDaPartida, nomeDaPartida, RESULTADO } from './ecra-partidas.ts';
import { botao, mesaDeJogo } from './mesa.ts';
import { motorDoBot } from './motor-da-app.ts';
import type { Ecra, Pagina } from './navegacao.ts';
import type { Caso, Sequencias } from './painel-porque.ts';
import type { Preferencias } from './preferencias.ts';
import type { Sons } from './sons.ts';
import type { Sinais } from './tabuleiro.ts';

export interface PedidoDeRever {
  partida: PartidaGuardada;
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

/** Com menos jogadas iguais, ainda não se pode dizer que abertura era. */
const JOGADAS_PARA_RECONHECER = 3;

/**
 * Rever uma partida tua: primeiro, onde saíste do repertório; depois, os teus erros, um a um, até
 * achares uma jogada melhor; no fim, o gráfico da partida inteira.
 */
export function ecraRever(pedido: PedidoDeRever): Ecra {
  const { partida, minhas, ligadas, todas, progresso, preferencias, sons, aoAbrir, aoVoltar } = pedido;
  const { cor } = partida;
  const inteira = jogoDe(partida);
  const teoria = teoriaLivre(todas, cor);
  const { doRepertorio } = teoria;
  const avaliacoes = partida.analise ? reporAnalise(inteira, partida.analise) : new Avaliacoes();
  const saida = saidaDoRepertorio(inteira, cor, ligadas);
  const ateASaida = saida ? jogoDe({ lances: primeiras(saida.n + (saida.lance ? 1 : 0)) }) : inteira;

  let onde: 'saida' | 'erros' | 'fim' = 'saida';
  let revisao: Revisao | null = null;
  /** Só depois de a tua tentativa estar avaliada é que se mostra o que ela vale. */
  let aProcurar = false;
  /** A posição que está à vista. */
  let aVer = 0;
  const fim = fimDaPartida();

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
    sinal: (n, minhas) => sinalDaJogada(n, minhas),
    aoVer: (n) => {
      aVer = n;
      botaoPorque.hidden = onde !== 'fim' || !erroEm(n);
      fim.marcar(n);
    },
    porque: { motor: motorDoBot, aoCalcular: guardarSequencias },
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
  const botaoPorque = botao('Porquê?', () => {
    const erro = erroEm(aVer);
    if (erro) explicar(erro);
  });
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
    const { texto, nota, tom } = explicarSaida(saida);
    mesa.dizer(texto, tom, nota);
    mostrarBotoes(botaoErros, ...(saida ? [botaoTreinar] : []));
  }

  function explicarSaida(saiu: Saida | null): { texto: string; nota: string; tom: 'normal' | 'certo' | 'desvio' } {
    if (!saiu) {
      const outra = saidaDoRepertorio(inteira, cor, todas);
      const parecida = outra && outra.n >= JOGADAS_PARA_RECONHECER;
      return {
        texto: 'Nenhuma das tuas aberturas apareceu nesta partida.',
        nota: parecida ? `Foi parecida com "${outra.abertura}". Está em Aberturas, se a quiseres ligar.` : '',
        tom: 'normal',
      };
    }
    const { quem, lance, n, esperadas, abertura } = saiu;
    const jogada = lance && jogadaComNumero(n + 1, lance.san);
    if (quem === 'tu') {
      const certas = [...new Set(esperadas.map(({ san }) => jogadaComNumero(n + 1, san)))].slice(0, 2).join(' ou ');
      return { texto: `Saíste do repertório com ${jogada}.`, nota: `Em "${abertura}", a tua linha era ${certas}.`, tom: 'desvio' };
    }
    if (quem === 'adversario') {
      return {
        texto: `Seguiste a tua linha até ele jogar ${jogada}.`,
        nota: `Em "${abertura}", ${sobreAResposta(saiu)}.`,
        tom: 'certo',
      };
    }
    // Sem jogada a seguir, mas com a linha por acabar: foi a partida que acabou primeiro.
    if (esperadas.length > 0) return { texto: 'Seguiste a tua linha até a partida acabar.', nota: `Em "${abertura}".`, tom: 'certo' };
    return { texto: 'Seguiste a tua linha até ao fim!', nota: `Em "${abertura}". Daqui para a frente foi contigo.`, tom: 'certo' };
  }

  /** O que fazer para treinar a resposta dele. */
  function sobreAResposta({ abertura, n, lance }: Saida): string {
    const onde = ondeHaResposta(todas, cor, inteira.chaves[n]!, lance!.uci, abertura);
    if (!onde) return 'a app não tem linhas para essa resposta. Daqui para a frente foi contigo';
    if (ligadas.has(onde.abertura)) return `essa resposta só se treina a partir do nível ${onde.nivel}`;
    const aPartirDe = onde.nivel > (progresso.nivelDasLinhas ?? NIVEL_DE_ORIGEM) ? ` a partir do nível ${onde.nivel}` : '';
    return `essa resposta treina-se noutro grupo${aPartirDe}: "${onde.abertura}". Podes ligá-lo em Aberturas`;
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
      if (!jogo.fim) await avaliador.avaliar(jogo);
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
    revisao!.comAjuda = true;
    revisao!.repetir();
    revisao!.acertar();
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

  /** O que havia de mal na jogada da partida. */
  function explicar({ n, lance, antes, depois, efeito }: JogadaAvaliada): void {
    const sinal = mesa.novaTarefa();
    void mesa.porque!.abrir(
      {
        fen: inteira.vista(n - 1).fen,
        jogada: lance.uci,
        classe: efeito,
        castigo: sequenciaEm(n),
        melhor: sequenciaEm(n - 1),
        trocada: inteira.historico[n - 2]?.captura ?? null,
        fecha: onde === 'fim',
        nota: `A tua vantagem passava de ${escreverComLado(antes)} para ${escreverComLado(depois)}.`,
      },
      sinal,
    );
  }

  /** Numa partida já analisada, as sequências só se calculam quando as pedes. Ficam para a próxima vez. */
  function guardarSequencias({ fen }: Caso, { castigo, melhor }: Sequencias): void {
    const n = inteira.chaves.findIndex((_, i) => inteira.vista(i).fen === fen);
    if (n < 0 || !partida.analise) return;
    partida.analise = {
      ...partida.analise,
      sequencias: {
        ...partida.analise.sequencias,
        ...(melhor.length > 0 && { [n]: melhor.join(' ') }),
        ...(castigo.length > 0 && { [n + 1]: castigo.join(' ') }),
      },
    };
    minhas.atualizar(partida.id, { analise: partida.analise });
  }

  const erroEm = (n: number): JogadaAvaliada | undefined => revisao?.erros.find((e) => e.n === n);

  /** Enquanto procuras, só se vê o sinal da jogada que fizeste na partida. */
  function sinalDaJogada(n: number, minhas: readonly JogadaAvaliada[]): Sinais['icone'] {
    if (aProcurar) {
      const { erro, tentativa } = revisao!;
      return erro && !tentativa && n === erro.n - 1 ? { casa: erro.lance.para, classe: erro.efeito } : null;
    }
    if (onde === 'fim') return fim.sinal(n);
    const minha = minhas.find((m) => m.n === n);
    if (!minha) return null;
    const { lance, efeito } = minha;
    const chave = inteira.chaves[n - 1]!;
    const melhor = avaliacoes.ler(chave)?.melhor;
    return { casa: lance.para, classe: classeDe(efeito, lance.uci, melhor, doRepertorio(chave, lance.uci)) };
  }

  function repetir(): void {
    revisao!.repetir();
    perguntar();
  }

  function seguinte(): void {
    revisao!.seguinte();
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    mostrarBotoes(botaoVoltarAsPartidas, ...(erros.length > 0 ? [botaoRever] : []), ...(erroEm(aVer) ? [botaoPorque] : []));
  }

  function explicarJogada(n: number): { texto: string; nota: string } {
    const jogo = onde === 'fim' ? inteira : onde === 'erros' ? revisao!.jogo : ateASaida;
    const lance = jogo.historico[n - 1];
    if (!lance) return { texto: 'A ver a posição inicial.', nota: 'Usa as setas para andares para a frente.' };
    const jogada = jogadaComNumero(n, lance.san);
    const erro = onde === 'fim' ? revisao!.erros.find((e) => e.n === n) : undefined;
    const vista = onde === 'fim' ? fim.jogada(n) : undefined;
    if (!erro) {
      const quem = lance.cor === cor ? 'Jogaste tu.' : 'Jogou ele.';
      return vista ? { texto: `${NOMES_DAS_CLASSES[vista.classe][0]}: ${jogada}.`, nota: quem } : { texto: `A ver ${jogada}.`, nota: quem };
    }
    const melhor = avaliacoes.ler(inteira.chaves[n - 1]!)?.melhor;
    const boa = melhor && jogoDe({ lances: `${primeiras(n - 1)} ${melhor}`.trim() }).historico[n - 1];
    return {
      texto: `${NOMES_DAS_CLASSES[vista?.classe ?? erro.efeito][0]}: ${jogada}.`,
      nota: boa ? `Melhor era ${notacaoPortuguesa(boa.san)}.` : '',
    };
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
      if (revisao.acabou && revisao.erros.length > 0) abrirFim();
      else if (revisao.atual > 0) abrirErro();
      else abrirSaida();
    },
    fechar: () => void mesa.fechar(),
  };
}
