import './estilo.css';
import { BotRepertorio } from '../bot/bot-repertorio.ts';
import { comecosSeguros } from '../praticar/seguras.ts';
import type { Importada } from '../progresso/dados.ts';
import { armazemDoNavegador, Progresso } from '../progresso/progresso.ts';
import { DIAS_DE_DESCANSO, horaDeExportar } from '../progresso/agenda.ts';
import type { Cor } from '../regras/jogo.ts';
import { NIVEL_DE_ORIGEM, type Nivel } from '../niveis/niveis.ts';
import { podesSubir } from '../niveis/subir.ts';
import { ficaEmPausa, noNivel, type AberturaNoNivel } from '../niveis/vista.ts';
import { MeuNivel } from '../partidas/meu-nivel.ts';
import { MinhasPartidas } from '../partidas/minhas-partidas.ts';
import { encontros } from '../partidas/o-que-te-jogam.ts';
import { asQueTeAparecem } from '../praticar/contra-abertura.ts';
import { FINAIS } from '../praticar/finais.ts';
import { ateLa, posicoesGanhas, recordeDe } from '../praticar/ganhos.ts';
import { perigosDa } from '../praticar/perigos-da-abertura.ts';
import { nomeDoDia } from '../progresso/diario.ts';
import { daquiA } from '../progresso/erros.ts';
import { estadoDaLinha, porAprender } from '../progresso/resumo.ts';
import { DIAS_DA_SEMANA, resumoDaSemana } from '../progresso/semana.ts';
import { EscolhaDePuzzles } from '../puzzles/escolha.ts';
import {
  carregarCatalogo,
  distinguirDasDaApp,
  organizar,
  repertoriosPorAbertura,
  type Abertura,
} from '../repertorio/catalogo.ts';
import { lerImportado } from '../repertorio/pgn.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { aberturasAtivas, outrasQueFaltam } from '../treino/ativas.ts';
import { teoriaLivre } from '../treino/teoria.ts';
import { encontrarVariante, escolher, escolherRevisao, type Origem } from '../treino/escolha.ts';
import {
  descreverHoje,
  linhasPorDia,
  minutosDeHoje,
  MUITAS_ATRASADAS,
  quantasAtrasadas,
  SessaoDeHoje,
  treinoDeHoje,
} from '../treino/hoje.ts';
import { acompanharOAparelho, aplicarAspeto } from './aspeto.ts';
import { el } from './dom.ts';
import { ecraAbertura } from './ecra-abertura.ts';
import { ecraAberturas, type VistaDasAberturas } from './ecra-aberturas.ts';
import { ecraAprender } from './ecra-aprender.ts';
import { ecraCastigar } from './ecra-castigar.ts';
import { ecraComer } from './ecra-comer.ts';
import { ecraContra, ecraContraVariantes } from './ecra-contra.ts';
import { ecraContraJogar, type EscolhasContra } from './ecra-contra-jogar.ts';
import { ecraCoordenadas } from './ecra-coordenadas.ts';
import { ecraDefinicoes } from './ecra-definicoes.ts';
import { ecraErros } from './ecra-erros.ts';
import { ecraEscapar, ecraPerigos } from './ecra-escapar.ts';
import { ecraEscolher } from './ecra-escolher.ts';
import { ecraFinais } from './ecra-finais.ts';
import { ecraFinal } from './ecra-final.ts';
import { ecraGanhos } from './ecra-ganhos.ts';
import { ecraHoje } from './ecra-hoje.ts';
import { ecraInicial } from './ecra-inicial.ts';
import { ecraJogar } from './ecra-jogar.ts';
import { ecraLinha } from './ecra-linha.ts';
import { ecraNivel } from './ecra-nivel.ts';
import { ecraPartida } from './ecra-partida.ts';
import { ecraPartidas } from './ecra-partidas.ts';
import { ecraPerigo } from './ecra-perigo.ts';
import { ecraPraticar } from './ecra-praticar.ts';
import { ecraProgresso } from './ecra-progresso.ts';
import { ecraPuzzles } from './ecra-puzzles.ts';
import { ecraLinhas } from './ecra-linhas.ts';
import { ecraRever } from './ecra-rever.ts';
import { ecraSeguras } from './ecra-seguras.ts';
import { ecraTreino } from './ecra-treino.ts';
import { ecraVariante } from './ecra-variante.ts';
import type { PedidoDeImportacao } from './importar-pgn.ts';
import { navegacao, type Ecra, type Pagina } from './navegacao.ts';
import { exportarProgresso } from './painel-copias.ts';
import { perguntar } from './pergunta.ts';
import { Preferencias } from './preferencias.ts';
import { Sons } from './sons.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;
/** Quanto tempo descansa a sugestão de subir de nível depois de um "Agora não". */
const DIAS_SEM_SUGERIR = 14;
/** Chega para uns minutos. Os outros ficam para a vez seguinte. */
const ERROS_DE_CADA_VEZ = 10;

const preferencias = new Preferencias(armazemDoNavegador);
aplicarAspeto(preferencias);
/** Uma jogada é das tuas linhas? As de brancas e as de pretas estão em repertórios diferentes. */
function asLinhasDosDoisLados(todas: readonly Abertura[]) {
  const repertorios = repertoriosPorAbertura(todas);
  const teorias = { brancas: teoriaLivre(repertorios, 'brancas'), pretas: teoriaLivre(repertorios, 'pretas') };
  return (cor: Cor, chave: string, uci: string): boolean => teorias[cor].doRepertorio(chave, uci);
}

acompanharOAparelho(preferencias);

try {
  const daApp = carregarCatalogo();
  const progresso = new Progresso(armazemDoNavegador);
  const minhasPartidas = new MinhasPartidas(armazemDoNavegador);
  const contraOBot = MinhasPartidas.contraOBot(armazemDoNavegador);
  /** As tuas linhas, dos dois lados. Mudam se importares ou apagares uma abertura. */
  let asTuasLinhas = asLinhasDosDoisLados(daApp);
  const nivelDeJogo = new MeuNivel({
    importadas: () => minhasPartidas.todas,
    contraOBot: () => contraOBot.todas,
    escolhido: () => progresso.nivelDasLinhas,
    doRepertorio: (cor, chave, uci) => asTuasLinhas(cor, chave, uci),
  });
  /** O que um ecrã com partidas contra o bot precisa de saber. */
  const comOBot = { contraOBot, meuNivel: nivelDeJogo };
  progresso.guardarCopiaDaVersao5();
  progresso.recuperarAMeio();
  progresso.espalhar(linhasPorDia(preferencias.minutos));
  // Conta-se a partir de agora, para o lembrete não aparecer logo no primeiro dia.
  // Uma data no futuro só pode vir de um relógio trocado.
  if (preferencias.exportado === 0 || preferencias.exportado > Date.now()) preferencias.exportado = Date.now();
  // O primeiro resumo da semana só vem quando já houver uma semana para resumir.
  if (preferencias.semanaVista === 0 || preferencias.semanaVista > Date.now()) preferencias.semanaVista = Date.now();
  const sons = new Sons(preferencias);
  const escolhaDePuzzles = new EscolhaDePuzzles();
  const vista: VistaDasAberturas = { pesquisa: '', outras: false };
  const vistaDeContra = { pesquisa: '' };
  /** Como jogaste da última vez contra uma abertura. Null se ainda não jogaste. */
  let escolhasContra: EscolhasContra | null = null;
  /** Para mostrar na página a que voltares. */
  let aviso: string | undefined;
  const lerAviso = () => {
    const agora = aviso;
    aviso = undefined;
    return agora;
  };
  /** O treino de hoje, enquanto a app estiver aberta: se saíres a meio, continuas onde ias. */
  let hoje: SessaoDeHoje | null = null;

  const importar: PedidoDeImportacao = {
    reservados: new Set(daApp.map((a) => a.nome)),
    existe: (nome) => progresso.importadas.some((i) => i.nome === nome),
    guardar: (nova) => {
      vista.pesquisa = ''; // Senão, os resultados antigos escondiam a abertura nova.
      return progresso.guardarImportada(nova);
    },
  };

  let importadas: { texto: string; aberturas: Abertura[] } = { texto: '', aberturas: [] };

  /** As aberturas da app e as que o utilizador importou. Só volta a ler os PGN se eles mudarem. */
  function todasAsAberturas(): Abertura[] {
    const texto = JSON.stringify(progresso.importadas);
    if (texto !== importadas.texto) {
      importadas = { texto, aberturas: distinguirDasDaApp(progresso.importadas.flatMap(ler), daApp) };
      asTuasLinhas = asLinhasDosDoisLados([...daApp, ...importadas.aberturas]);
    }
    return [...daApp, ...importadas.aberturas];
  }

  function ler({ nome, pgn, cor }: Importada): Abertura[] {
    try {
      return organizar(lerImportado(pgn, nome, cor).linhas).map((a) => ({ ...a, importada: nome }));
    } catch (erro) {
      // Um PGN estragado não pode impedir a app de abrir.
      console.error(`Não consegui ler "${nome}".`, erro);
      return [];
    }
  }

  const asAtivas = <A extends Abertura>(aberturas: readonly A[]) => aberturasAtivas(aberturas, progresso.escolhas);

  const meuNivel = (): Nivel => progresso.nivelDasLinhas ?? NIVEL_DE_ORIGEM;

  /** As aberturas no teu nível ou, se a página o pedir, noutro que estejas a espreitar. */
  const vistas = (todas: readonly Abertura[], { nivel, linha }: Origem = {}): AberturaNoNivel[] =>
    noNivel(todas, progresso, { nivel: nivel ?? meuNivel(), manter: progresso.manterTreinadas, semFalta: linha });

  const { comecar, abrir: aoAbrir, substituir, voltar: aoVoltar, refrescar } = navegacao(app, criar);

  /** Se a página pedida já não existir (abertura apagada, por exemplo), mostra o início. */
  function criar(pagina: Pagina): Ecra {
    const todas = todasAsAberturas();
    diaDoInicio = '';
    // Da primeira vez, a única decisão é o nível.
    if (progresso.nivelDasLinhas === null) return escolherNivel(todas);
    return paginaPedida(pagina, todas, vistas(todas, pagina.origem)) ?? { elemento: inicio(vistas(todas)) };
  }

  /** `todas` tem as linhas por inteiro, para julgar as jogadas; `aberturas`, só o que se treina no nível. */
  function paginaPedida(
    { tipo, origem = {}, rever, id, erro }: Pagina,
    todas: readonly Abertura[],
    aberturas: readonly AberturaNoNivel[],
  ): Ecra | null {
    if (tipo === 'treino') return treino(origem, rever ?? false, aberturas, todas);
    if (tipo === 'hoje') return treinarHoje(aberturas, todas);
    if (tipo === 'erros') return osMeusErros(todas);
    if (tipo === 'puzzles') return puzzles();
    if (tipo === 'sequencia') return puzzles(true);
    if (tipo === 'jogar') return jogar(aberturas, todas, id === 'realista');
    if (tipo === 'contra') return contra(origem, todas);
    if (tipo === 'contra-jogar') return jogarContra(origem, id === 'surpresa', aberturas, todas);
    if (tipo === 'partidas') return asMinhasPartidas(aberturas);
    if (tipo === 'partida') return reverPartida(id, erro, aberturas, todas);
    if (tipo === 'finais') return ecraFinais({ progresso, nivel: meuNivel(), aoAbrir, aoVoltar });
    if (tipo === 'final') return umFinal(id);
    if (tipo === 'seguras') return jogadasSeguras(aberturas);
    if (tipo === 'perigo') return jogoRapido(ecraPerigo);
    if (tipo === 'comer') return jogoRapido(ecraComer);
    if (tipo === 'castigar') return castigar();
    if (tipo === 'ganhos') return osGanhos();
    if (tipo === 'ganho') return umGanho(id, todas);
    if (tipo === 'coordenadas') return jogoRapido(ecraCoordenadas);
    if (tipo === 'praticar') return praticar(todas);
    if (tipo === 'progresso') return oMeuProgresso(aberturas);
    if (tipo === 'definicoes') return definicoes();
    if (tipo === 'nivel') return escolherNivel(todas, aoVoltar, origem.nivel);
    if (tipo === 'aberturas') return asAberturas(aberturas, todas);
    if (tipo === 'escolher') return escolherAberturas(aberturas);
    if (tipo === 'abertura') return paginaDaAbertura(origem, aberturas, todas);
    if (tipo === 'perigos') return osPerigos(origem);
    const variante = encontrarVariante(origem, aberturas);
    if (!variante) return null;
    const abrir = abrirNoNivel(origem.nivel);
    const daAbertura = todas.find((a) => a.nome === origem.abertura)?.linhas ?? [];
    const emPausa = (linha: Linha) => ficaEmPausa(linha, daAbertura, progresso);
    if (tipo === 'variante') {
      return ecraVariante({ variante, emPausa, progresso, aviso: lerAviso(), aoAbrir: abrir, aoVoltar });
    }
    const comEsteId = (lista: readonly Linha[]) => lista.find((l) => l.id === origem.linha);
    const [noTeuNivel, linha] = [comEsteId(variante.linhas), comEsteId(todas.flatMap((a) => a.linhas))];
    if (!noTeuNivel || !linha) return null;
    if (tipo === 'escapar' && linha.queda) {
      sons.acordar();
      return ecraEscapar({ linha, sons, aoVoltar, aoAcabar: aoSair });
    }
    if (tipo !== 'linha') return null;
    const repertorio = repertoriosPorAbertura(todas).get(linha.abertura)!;
    return ecraLinha({ linha, noTeuNivel, emPausa: emPausa(noTeuNivel), repertorio, progresso, comBarra: preferencias.barra, aoAbrir: abrir, aoVoltar });
  }

  function osPerigos({ abertura = '' }: Origem): Ecra | null {
    const perigos = perigosDa(abertura);
    if (perigos.length === 0) return null;
    sons.acordar();
    return ecraPerigos({ perigos, sons, aoVoltar, aoAcabar: aoSair });
  }

  /** Se estás a espreitar outro nível, as páginas que abrires a partir dali são desse nível. */
  const abrirNoNivel = (nivel: Nivel | undefined) => (pagina: Pagina) =>
    aoAbrir({ ...pagina, ...(nivel && pagina.origem && { origem: { ...pagina.origem, nivel } }) });

  // ---------- O teu nível ----------

  function escolherNivel(todas: readonly Abertura[], voltar?: () => void, marcado?: Nivel): Ecra {
    return ecraNivel({
      aberturas: todas,
      ligadas: new Set(asAtivas(todas).map((a) => a.nome)),
      progresso,
      nivel: meuNivel(),
      marcado: marcado ?? meuNivel(),
      aoEscolher: (nivel, manter) => {
        const sabidas = new Set(linhasDoNivel(todas).filter((l) => estadoDaLinha(l, progresso) === 'sabida').map((l) => l.id));
        mudarNivel(nivel, manter, todas);
        const cresceram = linhasDoNivel(todas).filter((l) => sabidas.has(l.id) && porAprender(l, progresso)).length;
        if (voltar) aoSair(`O teu nível agora é ${nivel}. ${oQueCresceu(cresceram)}`);
        else void refrescar();
      },
      aoVoltar: voltar,
    });
  }

  const linhasDoNivel = (todas: readonly Abertura[]) => asAtivas(vistas(todas)).flatMap((a) => a.linhas);

  /** Sem isto, parecia que tinhas perdido as linhas que já sabias. */
  const oQueCresceu = (n: number): string =>
    n === 0
      ? ''
      : `${n === 1 ? '1 linha que sabias cresceu' : `${n} linhas que sabias cresceram`}. ` +
        'O que já sabes está guardado: só faltam as jogadas novas.';

  function mudarNivel(nivel: Nivel, manter: boolean, todas: readonly Abertura[]): void {
    progresso.escolherNivel(nivel, manter);
    escolhasContra = null;
    hoje = null; // O treino que estava a meio tinha as linhas do nível antigo.
    // As que estavam em pausa não voltam todas no mesmo dia.
    const ids = linhasDoNivel(todas).map((l) => l.id);
    progresso.retomar(ids, linhasPorDia(preferencias.minutos));
  }

  /** O dia que o início está a mostrar. Vazio se estiver outra página à vista. */
  let diaDoInicio = '';

  function inicio(aberturas: readonly AberturaNoNivel[]): HTMLElement {
    diaDoInicio = nomeDoDia();
    const ativas = asAtivas(aberturas);
    const lembrar = progresso.linhasTreinadas > 0 && horaDeExportar(preferencias);
    const para = Date.now() >= preferencias.subirDepois ? podesSubir(ativas, progresso, meuNivel()) : null;
    return ecraInicial({
      aberturas,
      ativas,
      progresso,
      nivel: meuNivel(),
      hoje: oQueHaHoje(ativas),
      aviso: lerAviso(),
      lembrete: lembrar ? { exportar: () => void exportar(), agoraNao } : undefined,
      subir: para === null ? undefined : { para, agoraNao: naoSubir },
      semana: Date.now() >= daquiA(DIAS_DA_SEMANA, preferencias.semanaVista) ? { ver: verASemana, fechar: fecharASemana } : undefined,
      aoAbrir,
    });
  }

  async function exportar(): Promise<void> {
    if (!(await exportarProgresso({ progresso, preferencias }))) return;
    aviso = 'Progresso exportado. Guarda o ficheiro num sítio seguro.';
    await refrescar();
  }

  function agoraNao(): void {
    preferencias.lembrarDepois = daquiA(DIAS_DE_DESCANSO, Date.now());
    void refrescar();
  }

  function naoSubir(): void {
    preferencias.subirDepois = daquiA(DIAS_SEM_SUGERIR, Date.now());
    void refrescar();
  }

  function verASemana(): void {
    preferencias.semanaVista = Date.now();
    aoAbrir({ tipo: 'progresso' });
  }

  function fecharASemana(): void {
    preferencias.semanaVista = Date.now();
    void refrescar();
  }

  /** O progresso é outro: o treino que estava a meio já não serve. */
  function aoImportar(texto: string): void {
    hoje = null;
    aoSair(texto);
  }

  function oMeuProgresso(aberturas: readonly AberturaNoNivel[]): Ecra {
    const ativas = asAtivas(aberturas);
    const contas = new AbortController();
    const semana = resumoDaSemana({
      sinal: contas.signal,
      partidas: minhasPartidas.todas,
      diario: progresso.diario,
      nivelDosPuzzles: progresso.puzzles.nivel,
      doRepertorio: asTuasLinhas,
    });
    const ecra = ecraProgresso({ aberturas, ativas, semana, progresso, preferencias, aoImportar, aoAbrir, aoVoltar });
    return { ...ecra, fechar: () => contas.abort() };
  }

  // ---------- As minhas aberturas ----------

  function asAberturas(aberturas: readonly AberturaNoNivel[], todas: readonly Abertura[]): Ecra {
    return ecraAberturas({
      aberturas,
      ativas: asAtivas(aberturas),
      todas: todas.flatMap((a) => a.linhas),
      nivel: meuNivel(),
      progresso,
      vista,
      aviso: lerAviso(),
      aoAbrir,
      aoVoltar,
    });
  }

  function escolherAberturas(aberturas: readonly AberturaNoNivel[]): Ecra {
    const aoLigar = (nome: string, ligada: boolean) => void ligar(nome, ligada);
    return ecraEscolher({ aberturas, ativas: asAtivas(aberturas), nivel: meuNivel(), aoLigar, aoVoltar });
  }

  function paginaDaAbertura(
    origem: Origem,
    aberturas: readonly AberturaNoNivel[],
    todas: readonly Abertura[],
  ): Ecra | null {
    const comEsteNome = <A extends Abertura>(lista: readonly A[]) => lista.find((a) => a.nome === origem.abertura);
    const abertura = comEsteNome(aberturas);
    if (!abertura) return null;
    const ativas = asAtivas(aberturas);
    const ligada = ativas.includes(abertura);
    return ecraAbertura({
      abertura,
      todas: comEsteNome(todas)!.linhas,
      nivel: meuNivel(),
      aoVerNivel: (nivel) => {
        const { nivel: _, ...semNivel } = origem;
        substituir({ tipo: 'abertura', origem: nivel === meuNivel() ? semNivel : { ...semNivel, nivel } });
      },
      aoManter: () => {
        mudarNivel(meuNivel(), true, todas);
        void refrescar();
      },
      progresso,
      ligada,
      aUltima: ligada && ativas.length === 1,
      aoLigar: (nova) => void ligar(abertura.nome, nova),
      aoAbrir: abrirNoNivel(origem.nivel),
      aoVoltar,
      aoApagar: aoSair,
      perigos: abertura.importada === undefined ? perigosDa(abertura.nome).length : 0,
      aviso: lerAviso(),
    });
  }

  async function ligar(nome: string, ligada: boolean): Promise<void> {
    const aberturas = vistas(todasAsAberturas());
    const ligarUma = (qual: string) => {
      progresso.ligarAbertura(qual, true);
      // Se esteve desligada muito tempo, as linhas atrasadas não voltam todas no mesmo dia.
      const ids = aberturas.find((a) => a.nome === qual)?.linhas.map((l) => l.id) ?? [];
      progresso.retomar(ids, linhasPorDia(preferencias.minutos));
    };
    if (ligada) ligarUma(nome);
    else progresso.ligarAbertura(nome, false);
    const faltam = ligada ? outrasQueFaltam(nome, aberturas, asAtivas(aberturas)) : [];
    if (faltam.length > 0) {
      const sim = await perguntar(
        `Ligar também ${faltam.map((f) => `"${f}"`).join(' e ')}?\n\n` +
          'São linhas curtas, para quando o adversário responde de outra maneira.',
        'Ligar também',
        'Agora não',
      );
      if (sim) faltam.forEach(ligarUma);
    }
    await refrescar();
  }

  // ---------- Treinar ----------

  function treino(
    origem: Origem,
    rever: boolean,
    aberturas: readonly AberturaNoNivel[],
    todas: readonly Abertura[],
  ): Ecra | null {
    const abertura = aberturas.find((a) => a.nome === origem.abertura);
    const escolha =
      (rever && abertura && escolherRevisao(abertura, progresso)) ||
      escolher(origem, aberturas, progresso, asAtivas(aberturas));
    if (!escolha) return null;
    preferencias.ultimo = { ...escolha.origem, ...(origem.nivel && { nivel: origem.nivel }) };
    sons.acordar();
    const repertorios = repertoriosPorAbertura(todas);
    return ecraLinhas({ escolha, repertorios, progresso, preferencias, ...comOBot, nivel: meuNivel(), sons, aoAbrir, aoVoltar });
  }

  function praticar(todas: readonly Abertura[]): Ecra {
    // Se a abertura tiver sido apagada entretanto, não há nada para continuar.
    const { ultimo: origem } = preferencias;
    const escolha = origem && escolher(origem, vistas(todas, origem), progresso);
    const ultimo = escolha && { ...escolha, origem };
    return ecraPraticar({ progresso, partidas: minhasPartidas.todas, ultimo, aviso: lerAviso(), aoAbrir, aoVoltar });
  }

  const definicoes = (): Ecra => ({
    elemento: ecraDefinicoes({
      progresso,
      preferencias,
      sons,
      importar,
      aoMudarNivel: () => aoAbrir({ tipo: 'nivel' }),
      aoSair,
    }),
  });

  /** Volta à página anterior, com um aviso para mostrar lá. */
  function aoSair(novo?: string): void {
    aviso = novo;
    aoVoltar();
  }

  // ---------- As minhas partidas ----------

  function asMinhasPartidas(aberturas: readonly AberturaNoNivel[]): Ecra {
    const aoMudar = (novo: string) => {
      aviso = novo;
      void refrescar();
    };
    const comum = { minhas: minhasPartidas, contraOBot, ligadas: asAtivas(aberturas) };
    return ecraPartidas({ ...comum, aviso: lerAviso(), aoMudar, aoAbrir, aoVoltar });
  }

  function reverPartida(id: string | undefined, erro: number | undefined, aberturas: readonly AberturaNoNivel[], todas: readonly Abertura[]): Ecra | null {
    // As do bot estão noutra lista, mas revêem-se da mesma maneira.
    const minhas = [minhasPartidas, contraOBot].find((lista) => lista.achar(id));
    const partida = minhas?.achar(id);
    if (!minhas || !partida) return null;
    sons.acordar();
    return ecraRever({
      partida,
      erro,
      minhas,
      meuNivel: nivelDeJogo,
      ligadas: repertoriosPorAbertura(asAtivas(aberturas)),
      todas: repertoriosPorAbertura(todas),
      progresso,
      preferencias,
      sons,
      aoAbrir,
      aoVoltar,
    });
  }

  // ---------- Os meus erros, puzzles e o treino de hoje ----------

  function osMeusErros(aberturas: readonly Abertura[]): Ecra | null {
    const erros = progresso.errosPorRever().slice(0, ERROS_DE_CADA_VEZ);
    if (erros.length === 0) return null;
    sons.acordar();
    const repertorios = repertoriosPorAbertura(aberturas);
    return ecraErros({ erros, repertorios, progresso, sons, aoVoltar, aoAcabar: aoSair });
  }

  function puzzles(emSequencia = false): Ecra {
    sons.acordar();
    return ecraPuzzles({ progresso, sons, escolha: escolhaDePuzzles, emSequencia, aoVoltar });
  }

  function castigar(): Ecra {
    sons.acordar();
    const { nivel } = progresso.puzzles;
    return ecraCastigar({ partidas: minhasPartidas.todas, nivel, sons, aoVoltar, aoAcabar: aoSair });
  }

  const osGanhos = (): Ecra => ecraGanhos({ posicoes: posicoesGanhas(minhasPartidas.todas), progresso, aoAbrir, aoVoltar });

  /** Uma posição ganha de uma partida tua, contra alguém do teu nível. */
  function umGanho(id: string | undefined, todas: readonly Abertura[]): Ecra | null {
    const partida = minhasPartidas.achar(id);
    const [posicao] = partida ? posicoesGanhas([partida]) : [];
    if (!partida || !posicao) return null;
    sons.acordar();
    return ecraPartida({
      jogo: ateLa(partida, posicao.n),
      teoria: teoriaLivre(repertoriosPorAbertura(todas), partida.cor),
      ...{ progresso, preferencias, ...comOBot, sons, aoAbrir, aoVoltar },
      realista: meuNivel(),
      comeco: 'Estavas a ganhar aqui. Agora ganha mesmo!',
      seguinte: { nome: 'Outra posição', abrir: aoVoltar },
      aoAcabar: (resultado, comAjuda) => {
        const qual = recordeDe(partida.id);
        if (resultado === 'ganhei' && !comAjuda) progresso.baterRecorde(qual, progresso.recorde(qual) + 1);
      },
    });
  }

  function umFinal(id: string | undefined): Ecra | null {
    const final = FINAIS.find((f) => f.id === id);
    if (!final) return null;
    sons.acordar();
    return ecraFinal({ final, progresso, sons, aoVoltar });
  }

  function jogar(aberturas: readonly AberturaNoNivel[], todas: readonly Abertura[], realista: boolean): Ecra {
    sons.acordar();
    const comum = { repertorios: repertoriosPorAbertura(todas), ligadas: repertoriosPorAbertura(asAtivas(aberturas)) };
    return ecraJogar({ ...comum, realista: realista ? meuNivel() : undefined, progresso, preferencias, ...comOBot, sons, aoAbrir, aoVoltar });
  }

  /** Que abertura joga o bot e, depois de a escolheres, que variante. */
  function contra({ abertura: nome }: Origem, todas: readonly Abertura[]): Ecra | null {
    const comum = { progresso, aoAbrir, aoVoltar };
    if (nome === undefined) {
      const maisComuns = asQueTeAparecem(minhasPartidas.todas, todas);
      return ecraContra({ ...comum, aberturas: todas, maisComuns, vista: vistaDeContra });
    }
    const abertura = todas.find((a) => a.nome === nome);
    return abertura ? ecraContraVariantes({ ...comum, abertura }) : null;
  }

  function jogarContra(origem: Origem, aSorte: boolean, aberturas: readonly AberturaNoNivel[], todas: readonly Abertura[]): Ecra | null {
    const abertura = todas.find((a) => a.nome === origem.abertura);
    const variante = encontrarVariante(origem, todas);
    if (!aSorte && (!abertura || (origem.variante !== undefined && !variante))) return null;
    sons.acordar();
    escolhasContra ??= { nivel: meuNivel(), comTreinador: false, desdeAPrimeira: false };
    return ecraContraJogar({
      alvo: abertura && !aSorte ? { abertura, variante: variante?.nome, linha: variante?.linhas.find((l) => l.id === origem.linha) } : null,
      aberturas: todas,
      repertorios: repertoriosPorAbertura(todas),
      minhas: asAtivas(aberturas).flatMap((a) => a.linhas),
      escolhas: escolhasContra,
      ...{ progresso, preferencias, ...comOBot, sons, aoAbrir, aoVoltar },
    });
  }

  /** Do fim das linhas que já treinaste ou, se ainda não treinaste nenhuma, das mais comuns das tuas aberturas. */
  function jogadasSeguras(aberturas: readonly AberturaNoNivel[]): Ecra | null {
    const linhas = comecosSeguros(asAtivas(aberturas).flatMap((a) => a.linhas), progresso);
    if (linhas.length === 0) return null;
    sons.acordar();
    const bot = new BotRepertorio(() => linhas);
    const comeco = () => {
      const { final, cor, abertura } = bot.proximaLinha();
      return { fen: `${final} 0 1`, cor, nome: abertura };
    };
    return ecraSeguras({ comeco, nivel: meuNivel(), progresso, sons, aoVoltar });
  }

  function jogoRapido(criar: typeof ecraCoordenadas): Ecra {
    sons.acordar();
    return criar({ progresso, sons, aoVoltar });
  }

  /** O treino que ficou a meio, se for deste dia e as aberturas dele ainda estiverem ligadas. */
  function aMeio(ativas: readonly Abertura[]): SessaoDeHoje | null {
    if (!hoje || hoje.dia !== nomeDoDia()) return null;
    const { feitos, acabou, dia } = hoje.retomar(progresso);
    if (acabou) preferencias.hojeFeito = dia;
    // Se ainda não fizeste nada, mais vale um novo: podes ter mudado os minutos ou as aberturas.
    if (feitos === 0 || acabou) return null;
    const ligada = (nome: string) => ativas.some((a) => a.nome === nome);
    return hoje.passos.every((p) => !('linha' in p) || ligada(p.linha.abertura)) ? hoje : null;
  }

  /** As linhas que te apareceram nas partidas são as primeiras a entrar. */
  const passosDeHoje = (ativas: readonly Abertura[]) =>
    treinoDeHoje(ativas, progresso, {
      minutos: preferencias.minutos,
      encontros: encontros(minhasPartidas.todas, ativas.flatMap((a) => a.linhas)),
    });

  function oQueHaHoje(ativas: readonly Abertura[]): { titulo: string; nota: string } {
    const sessao = aMeio(ativas);
    if (sessao) {
      return { titulo: 'Continuar o treino de hoje', nota: `Vais em ${sessao.feitos} de ${sessao.passos.length}.` };
    }
    if (preferencias.hojeFeito === nomeDoDia()) {
      return { titulo: 'Treino de hoje feito', nota: 'Se quiseres, podes fazer outro.' };
    }
    const passos = passosDeHoje(ativas);
    const atrasadas = quantasAtrasadas(ativas, progresso);
    const semNovas =
      atrasadas > MUITAS_ATRASADAS ? ` Hoje não há linhas novas: tens ${atrasadas} à espera de revisão.` : '';
    return {
      titulo: 'Treino de hoje',
      nota: `Cerca de ${minutosDeHoje(passos)} minutos: ${descreverHoje(passos)}.${semNovas}`,
    };
  }

  function treinarHoje(aberturas: readonly AberturaNoNivel[], todas: readonly Abertura[]): Ecra {
    const ativas = asAtivas(aberturas);
    const sessao = (hoje = aMeio(ativas) ?? new SessaoDeHoje(passosDeHoje(ativas), progresso));
    const repertorios = repertoriosPorAbertura(todas);
    const comum = { repertorios, progresso, sons, aoVoltar };
    sons.acordar();
    return ecraHoje({
      sessao,
      criarPasso: (passo, faixa) => {
        if (passo.tipo === 'puzzle') {
          return ecraPuzzles({ progresso, sons, escolha: escolhaDePuzzles, passo: faixa, rever: passo.rever, aoVoltar });
        }
        if (passo.tipo === 'perigo') return ecraPerigo({ progresso, sons, passo: faixa, aoVoltar });
        if (passo.tipo === 'erro') {
          return ecraErros({ ...comum, erros: [passo.erro], passo: faixa, aoAcabar: aoSair });
        }
        const seguinte = { nome: faixa.ultimo ? 'Acabar' : 'Seguinte', abrir: faixa.seguinte };
        const daLinha = { ...comum, linha: passo.linha, preferencias, seguinte, passo: faixa };
        // Se entretanto a aprendeste noutro lado, já não é nova.
        return porAprender(passo.linha, progresso) ? ecraAprender(daLinha) : ecraTreino(daLinha);
      },
      aoAcabar: () => {
        preferencias.hojeFeito = sessao.dia;
      },
      aoVoltar,
    });
  }

  comecar();
  // A app pode ficar aberta de um dia para o outro: o início tem de mostrar o treino do dia novo.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && diaDoInicio !== '' && diaDoInicio !== nomeDoDia()) void refrescar();
  });
  // Pede ao navegador para não apagar o progresso quando faltar espaço.
  void navigator.storage?.persist?.().catch(() => {});
} catch (erro) {
  app.replaceChildren(
    el(
      'main',
      { className: 'inicio' },
      el('h1', {}, 'Não consegui ler as aberturas'),
      el('p', {}, erro instanceof Error ? erro.message : String(erro)),
    ),
  );
}
