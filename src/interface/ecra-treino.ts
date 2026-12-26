import { BotRepertorio } from '../bot/bot-repertorio.ts';
import { PassagemEmCurso } from '../progresso/passagem.ts';
import type { Passagem, Progresso } from '../progresso/progresso.ts';
import { passosDaLinha } from '../progresso/resumo.ts';
import { chaveDaPosicao, type Jogo, type Lance } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { julgarJogada } from '../treino/juiz.ts';
import { aberturaDaJogada, partilhaAPosicao } from '../treino/outra-abertura.ts';
import { teoriaDaLinha } from '../treino/teoria.ts';
import { Treino } from '../treino/treino.ts';
import type { Avaliacoes } from '../vantagem/avaliacoes.ts';
import type { Efeito } from '../vantagem/efeito.ts';
import { doLado } from '../vantagem/vantagem.ts';
import { ficaEmPausa } from '../niveis/vista.ts';
import { quandoVolta } from './datas.ts';
import { detalhesDoFim } from './detalhes-da-linha.ts';
import { el } from './dom.ts';
import { escolhaDeElo } from './escolha-de-elo.ts';
import { botao, esperar, mesaDeJogo, type Tom } from './mesa.ts';
import { motorDoBot } from './motor-da-app.ts';
import type { Ecra } from './navegacao.ts';
import { aTua } from './painel-vantagem.ts';
import type { Passo } from './passo.ts';
import { comoEstava, oQueMudou } from './passos.ts';
import type { Preferencias } from './preferencias.ts';
import type { Sons } from './sons.ts';

const ESPERA_DO_BOT_MS = 450;
const ESPERA_AO_SAIR_MS = 300;

/** O que dizer de uma jogada fora da linha que não era boa. */
const GRAVIDADE: Partial<Record<Efeito, [nome: string, quanto: string]>> = {
  imprecisa: ['Imprecisa', 'um pouco'],
  erro: ['Erro', 'bastante'],
  'erro-grave': ['Erro grave', 'muito'],
};

/** O botão que aparece quando a linha acaba. */
export interface OQueSeSegue {
  nome: string;
  abrir(): void;
}

export interface PedidoDeTreino {
  linha: Linha;
  repertorios: ReadonlyMap<string, Repertorio>;
  progresso: Progresso;
  preferencias: Preferencias;
  sons: Sons;
  seguinte: OQueSeSegue;
  /** Deixar esta a meio e passar a outra. */
  saltar?: OQueSeSegue;
  /** Continuar a jogar contra o bot, a partir da posição a que chegaste. */
  aoContinuar?(jogo: Jogo, avaliacoes: Avaliacoes): void;
  /** "10 jogadas seguras", a partir da posição a que chegaste. */
  aoSeguras?(jogo: Jogo): void;
  /** Só quando faz parte do treino de hoje. */
  passo?: Passo | undefined;
  aoVoltar(): void;
}

interface ErroNaLinha {
  fenAntes: string;
  lance: Lance;
  efeito: Efeito;
}

/** Rever uma linha: tu jogas o teu lado, o bot joga o outro, e a app diz se te lembraste. */
export function ecraTreino({
  linha,
  repertorios,
  progresso,
  preferencias,
  sons,
  seguinte,
  saltar,
  aoContinuar,
  aoSeguras,
  passo,
  aoVoltar,
}: PedidoDeTreino): Ecra {
  const treino = new Treino(linha, repertorios.get(linha.abertura)!, new BotRepertorio(() => [linha]));
  const passagem = new PassagemEmCurso();
  const teoria = teoriaDaLinha(repertorios, linha);
  const { jogo } = treino;

  const mesa = mesaDeJogo({
    teoria,
    preferencias,
    sons,
    passo,
    agora: () => ({
      jogo,
      podeMover: treino.estado === 'vez-do-utilizador',
      ultimaErrada: treino.estado === 'desvio',
    }),
    aoMover: (de, para, promocao) => {
      mesa.limparPista();
      botaoPista.textContent = 'Pista';
      const lance = treino.jogar(de, para, promocao);
      if (!lance) return atualizar();
      mesa.soar(lance);
      // Acertaste depois de um erro: antes de o bot jogar, vês o que o erro deixava fazer.
      const erro = porExplicar;
      porExplicar = null;
      if (erro && treino.estado === 'vez-do-bot') return explicarAntesDoBot(erro);
      avancar('Certo!', 'certo');
    },
    aoVoltar,
    // Só nas que saem da linha: nas outras, o ícone não ensinava nada.
    comIcone: (n, minhas) => (treino.desvio && n === jogo.historico.length ? aTua(n, minhas) : undefined),
    porque: { motor: motorDoBot },
  });

  /** O último erro, se ainda não o viste explicado. */
  let porExplicar: ErroNaLinha | null = null;
  /** Os desta passagem, para no fim veres o que era melhor. */
  const errosDaLinha: ErroNaLinha[] = [];

  const detalhes = el('div', { className: 'detalhes', hidden: true });
  const nivel = escolhaDeElo(progresso);
  const botaoPista = botao('Pista', mostrarPista);
  const botaoRepetir = botao('Repetir', repetir, 'principal');
  const botaoMostrar = botao('Mostrar', () => {
    botaoMostrar.disabled = true;
    passagem.comAjuda = true;
    const erro = porExplicar;
    porExplicar = null;
    if (erro) explicarErro(erro);
  });
  const botaoAvancar = botao('Continuar', () => avancar('Certo!', 'certo'), 'principal');
  const botaoSeguinte = botao(seguinte.nome, seguinte.abrir, 'principal');
  const botaoContinuar = botao('Continuar a partida', continuar);
  const botaoSaltar = saltar && botao(saltar.nome, saltar.abrir);

  const elemento = mesa.montar({
    antesDasJogadas: [detalhes],
    depoisDasJogadas: [nivel],
    botoes: [
      botaoRepetir,
      botaoMostrar,
      botaoAvancar,
      botaoSeguinte,
      botaoContinuar,
      botaoPista,
      mesa.botaoDesenhar,
      ...(botaoSaltar ? [botaoSaltar] : []),
    ],
  });

  function atualizar(): void {
    const { estado } = treino;
    const acabou = estado === 'fim-da-linha';
    mesa.atualizar();
    // Se a posição também for de outra abertura tua, diz qual estás a treinar.
    const partilhada = linha.oficial && partilhaAPosicao(repertorios, linha, jogo.chave);
    mesa.chamar(teoria.nome(jogo), partilhada ? linha.abertura : '');
    detalhes.hidden = !acabou;
    botaoPista.hidden = estado === 'desvio' || acabou;
    botaoPista.disabled = estado !== 'vez-do-utilizador';
    botaoRepetir.hidden = estado !== 'desvio';
    botaoMostrar.hidden = true;
    botaoAvancar.hidden = true;
    botaoSeguinte.hidden = !acabou;
    // Fora da linha já há três botões, e num telemóvel pequeno não cabem quatro.
    if (botaoSaltar) botaoSaltar.hidden = acabou || estado === 'desvio';
    deixarContinuar(acabou);
  }

  /** No treino de hoje não há partidas: uma inteira não cabe no tempo. */
  function deixarContinuar(sim: boolean): void {
    botaoContinuar.hidden = !sim || !aoContinuar || jogo.fim !== null;
    nivel.hidden = botaoContinuar.hidden;
  }

  /** Decide o que acontece a seguir a cada jogada. */
  function avancar(textoDaVez: string, tom: Tom = 'normal'): void {
    const sinal = mesa.novaTarefa();
    atualizar();
    switch (treino.estado) {
      case 'vez-do-bot':
        mesa.dizer(textoDaVez, tom);
        void esperar(ESPERA_DO_BOT_MS).then(() => {
          if (sinal.aborted) return;
          const lance = treino.jogarBot();
          if (lance) mesa.soar(lance);
          avancar(lance ? `O bot jogou ${notacaoPortuguesa(lance.san)}. É a tua vez.` : 'É a tua vez.');
        });
        break;
      case 'vez-do-utilizador':
        mesa.dizer(textoDaVez, tom);
        break;
      case 'desvio':
        void explicarDesvio(sinal);
        break;
      case 'fim-da-linha':
        mostrarFim();
        break;
    }
  }

  /** Avisa logo e, quando o motor acabar as contas, diz se a jogada era boa. */
  async function explicarDesvio(sinal: AbortSignal): Promise<void> {
    const { fenAntes, lance } = treino.desvio!;
    const jogada = notacaoPortuguesa(lance.san);
    const chaveAntes = chaveDaPosicao(fenAntes);
    const outra = aberturaDaJogada(repertorios, linha, chaveAntes, lance.uci);
    if (outra) {
      // Não é um erro: é a jogada certa de outra abertura tua.
      passagem.sairDaLinha();
      const nota = `Agora estás a treinar: ${linha.abertura}. Não conta como erro.`;
      return mesa.dizer(`${jogada} é de outra abertura: ${outra}.`, 'fora', nota);
    }
    mesa.dizer('Saíste da linha.', 'desvio', 'A ver se a jogada é boa…');
    try {
      // As contas continuam mesmo que repitas logo, para o erro ficar registado.
      const contas = julgarJogada(motorDoBot.obter(), fenAntes, lance.uci, undefined, (p) => aMeio({ pontos: doLado(p, lance.cor) }));
      passagem.juntar(contas);
      const aMeio = mesa.aCalcular(jogo.chave, contas);
      const juizo = await contas;
      const gravidade = GRAVIDADE[juizo.efeito];
      // Mesmo que já tenhas repetido, o erro conta: no fim da linha tens de o poder ver.
      const erro = { fenAntes, lance, efeito: juizo.efeito };
      if (gravidade) errosDaLinha.push(erro);
      if (sinal.aborted) return;
      mesa.avaliacoes.guardar(chaveAntes, { pontos: doLado(juizo.antes, lance.cor) });
      mesa.avaliacoes.guardar(jogo.chave, { pontos: doLado(juizo.depois, lance.cor) });
      mesa.mostrarVantagem();
      if (gravidade) {
        sons.tocar('erro');
        porExplicar = erro;
        botaoMostrar.hidden = false;
        botaoMostrar.disabled = false;
        const resposta = juizo.resposta && `O adversário pode responder ${notacaoPortuguesa(juizo.resposta)}.`;
        const texto = `${gravidade[0]}: ${jogada} piora ${gravidade[1]} a tua posição.`;
        return mesa.dizer(texto, 'desvio', resposta || 'Volta atrás e tenta outra vez.');
      }
      mesa.dizer(
        `Fora do repertório: ${jogada} ${juizo.efeito === 'neutra' ? 'serve' : 'é uma boa jogada'}, mas não é a da linha.`,
        'fora',
        `Repete para treinares a linha${aoContinuar ? ', ou continua a partida a partir daqui' : ''}.`,
      );
      deixarContinuar(true);
    } catch {
      motorDoBot.reiniciar();
      if (!sinal.aborted) mesa.dizer('Saíste da linha.', 'desvio', 'Não consegui avaliar a jogada.');
    }
  }

  /**
   * O que o erro deixava o adversário fazer. O que era melhor só se diz no fim da linha: a meio, mostrava as
   * jogadas que ainda te faltam.
   */
  function explicarErro({ fenAntes, lance, efeito }: ErroNaLinha, melhor?: string[]): void {
    const n = jogo.chaves.indexOf(chaveDaPosicao(fenAntes));
    const trocada = jogo.historico[n - 1]?.captura ?? null;
    void mesa.porque!.abrir({ fen: fenAntes, jogada: lance.uci, classe: efeito, castigo: [], melhor, trocada }, mesa.novaTarefa());
  }

  function explicarAntesDoBot(erro: ErroNaLinha): void {
    mesa.novaTarefa();
    atualizar();
    botaoAvancar.hidden = false;
    botaoPista.hidden = true;
    mesa.dizer('Certo!', 'certo', 'Vê o que a outra jogada deixava fazer. Depois, continua.');
    explicarErro(erro);
  }

  /** No fim, já se pode dizer tudo: a melhor é a da linha. */
  function revisaoDosErros(): HTMLElement | null {
    if (errosDaLinha.length === 0) return null;
    const { jogadas } = treino.linhaFeita;
    const vistos = new Map(errosDaLinha.map((erro) => [erro.fenAntes + erro.lance.uci, erro]));
    return el(
      'div',
      { className: 'pista' },
      el('p', {}, el('strong', {}, 'Os erros desta vez')),
      el(
        'div',
        { className: 'escolhas' },
        ...[...vistos.values()].map((erro) => {
          const daLinha = jogadas.findIndex((j) => j.chave === chaveDaPosicao(erro.fenAntes));
          const melhor = daLinha < 0 ? [] : jogadas.slice(daLinha).map((j) => j.uci);
          return botao(`Porquê? ${notacaoPortuguesa(erro.lance.san)}`, () => explicarErro(erro, melhor));
        }),
      ),
    );
  }

  function mostrarFim(): void {
    const { linhaFeita } = treino;
    const resultado = el('small', {});
    const antes = comoEstava(linhaFeita, progresso);
    void guardarPassagem(true).then((p) => {
      if (!p) return;
      const mudou = oQueMudou(antes, passosDaLinha(linhaFeita, progresso), p);
      const emPausa = ficaEmPausa(linhaFeita, repertorios.get(linha.abertura)!.linhas, progresso);
      resultado.textContent = `${comoCorreu(p)} ${mudou} ${quandoVolta(progresso.marcacao(linhaFeita.id), emPausa)}`;
    });
    // Só se vê quando o motor demora.
    void esperar(ESPERA_AO_SAIR_MS).then(() => (resultado.textContent ||= `${jaGuardada ? 'Já está guardada. ' : ''}Falta ver uma das tuas jogadas…`));
    sons.tocar('fim');
    mesa.dizer('Linha completa!', 'fim', resultado);
    const erros = revisaoDosErros();
    detalhes.replaceChildren(...(erros ? [erros] : []), ...detalhesDoFim(linhaFeita, aoSeguras && !jogo.fim ? seguras : undefined));
  }

  const comoCorreu = ({ erros, comAjuda, foraDaLinha }: Passagem): string => {
    if (erros > 0) return `Com ${erros} ${erros === 1 ? 'erro' : 'erros'}.`;
    if (comAjuda) return 'Sem erros, mas com pistas.';
    if (foraDaLinha) return 'Sem erros, mas não te lembraste de todas.';
    return 'Sem erros nem pistas.';
  };

  /** Mesmo que feches a app agora, a linha conta? */
  let jaGuardada = false;

  /** Guarda o que aconteceu nesta linha. Chamar outra vez não conta a dobrar. */
  function guardarPassagem(completa: boolean): Promise<Passagem | null> {
    const { id, jogadas } = completa ? treino.linhaFeita : linha;
    return progresso.registarQuandoAcabar({ id, ate: jogadas.length }, (aMeio) => passagem.terminar(completa, (p) => void (jaGuardada = aMeio(p))));
  }

  function repetir(): void {
    treino.repetir();
    avancar('Tenta outra vez.');
  }

  function seguras(): void {
    void guardarPassagem(false);
    aoSeguras?.(jogo);
  }

  function continuar(): void {
    void guardarPassagem(false);
    aoContinuar?.(jogo, mesa.avaliacoes);
  }

  /** 1.º clique: a ideia. 2.º clique: a jogada. */
  function mostrarPista(): void {
    const dada = treino.pedirPista();
    if (!dada) return;
    passagem.comAjuda = true;
    mesa.mostrarPista(dada.ideia, dada.jogada);
    if (dada.jogada) botaoPista.disabled = true;
    else botaoPista.textContent = 'Mostrar a jogada';
  }

  return {
    elemento,
    iniciar: () => {
      mesa.iniciar();
      motorDoBot.obter(); // Começa já a carregar, para a primeira avaliação ser rápida.
      const { abertura, cor } = linha;
      avancar(`Jogas de ${cor}: ${abertura}.${cor === 'brancas' ? ' Começas tu.' : ''}`);
    },
    async fechar(): Promise<void> {
      if (!mesa.fechar()) return;
      // Dá tempo a gravar, para o início já mostrar as linhas a rever. Se o motor ainda estiver
      // a fazer contas, não ficas à espera: o erro é gravado quando ele acabar.
      await Promise.race([guardarPassagem(false), esperar(ESPERA_AO_SAIR_MS)]);
    },
  };
}
