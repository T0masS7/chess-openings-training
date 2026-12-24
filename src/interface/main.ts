import './estilo.css';
import type { Importada } from '../progresso/dados.ts';
import { armazemDoNavegador, Progresso } from '../progresso/progresso.ts';
import { nomeDoDia } from '../progresso/diario.ts';
import { EscolhaDePuzzles } from '../puzzles/escolha.ts';
import {
  carregarCatalogo,
  distinguirDasDaApp,
  organizar,
  repertoriosPorAbertura,
  type Abertura,
} from '../repertorio/catalogo.ts';
import { lerImportado } from '../repertorio/pgn.ts';
import { aberturasAtivas, faltamOutrasRespostas, OUTRAS_RESPOSTAS } from '../treino/ativas.ts';
import { encontrarVariante, escolher, escolherRevisao, type Origem } from '../treino/escolha.ts';
import { descreverHoje, linhasPorDia, minutosDeHoje, SessaoDeHoje, treinoDeHoje } from '../treino/hoje.ts';
import { acompanharOAparelho, aplicarAspeto } from './aspeto.ts';
import { el } from './dom.ts';
import { ecraAbertura } from './ecra-abertura.ts';
import { ecraAberturas } from './ecra-aberturas.ts';
import { ecraAprender } from './ecra-aprender.ts';
import { ecraDefinicoes } from './ecra-definicoes.ts';
import { ecraErros } from './ecra-erros.ts';
import { ecraHoje } from './ecra-hoje.ts';
import { ecraInicial, type VistaDoInicio } from './ecra-inicial.ts';
import { ecraLinha } from './ecra-linha.ts';
import { ecraPuzzles } from './ecra-puzzles.ts';
import { ecraLinhas } from './ecra-linhas.ts';
import { ecraTreino } from './ecra-treino.ts';
import { ecraVariante } from './ecra-variante.ts';
import type { PedidoDeImportacao } from './importar-pgn.ts';
import { navegacao, type Ecra, type Pagina } from './navegacao.ts';
import { perguntar } from './pergunta.ts';
import { Preferencias } from './preferencias.ts';
import { Sons } from './sons.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;
/** Chega para uns minutos. Os outros ficam para a vez seguinte. */
const ERROS_DE_CADA_VEZ = 10;

const preferencias = new Preferencias(armazemDoNavegador);
aplicarAspeto(preferencias);
acompanharOAparelho(preferencias);

try {
  const daApp = carregarCatalogo();
  const progresso = new Progresso(armazemDoNavegador);
  progresso.guardarCopiaDaVersao5();
  progresso.espalhar(linhasPorDia(preferencias.minutos));
  const sons = new Sons(preferencias);
  const escolhaDePuzzles = new EscolhaDePuzzles();
  const vista: VistaDoInicio = { pesquisa: '', outras: false };
  /** Para mostrar da próxima vez que o início aparecer. */
  let aviso: string | undefined;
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

  const asAtivas = (aberturas: readonly Abertura[]) => aberturasAtivas(aberturas, progresso.escolhas);

  const { comecar, abrir: aoAbrir, voltar: aoVoltar, refrescar } = navegacao(app, criar);

  /** Se a página pedida já não existir (abertura apagada, por exemplo), mostra o início. */
  function criar(pagina: Pagina): Ecra {
    const aberturas = todasAsAberturas();
    return paginaPedida(pagina, aberturas) ?? { elemento: inicio(aberturas) };
  }

  function paginaPedida({ tipo, origem = {}, rever }: Pagina, aberturas: readonly Abertura[]): Ecra | null {
    if (tipo === 'treino') return treino(origem, rever ?? false, aberturas);
    if (tipo === 'hoje') return treinarHoje(aberturas);
    if (tipo === 'erros') return osMeusErros(aberturas);
    if (tipo === 'puzzles') return puzzles();
    if (tipo === 'definicoes') return definicoes(aberturas);
    if (tipo === 'aberturas') return escolherAberturas(aberturas);
    if (tipo === 'abertura') return paginaDaAbertura(origem, aberturas);
    const variante = encontrarVariante(origem, aberturas);
    if (!variante) return null;
    if (tipo === 'variante') return ecraVariante({ variante, progresso, aoAbrir, aoVoltar });
    const linha = variante.linhas.find((l) => l.id === origem.linha);
    if (tipo !== 'linha' || !linha) return null;
    const repertorio = repertoriosPorAbertura(aberturas).get(linha.abertura)!;
    return ecraLinha({ linha, repertorio, progresso, comBarra: preferencias.barra, aoAbrir, aoVoltar });
  }

  function inicio(aberturas: readonly Abertura[]): HTMLElement {
    const ativas = asAtivas(aberturas);
    const ecra = ecraInicial({
      aberturas,
      ativas,
      progresso,
      ultimo: preferencias.ultimo,
      hoje: oQueHaHoje(ativas),
      vista,
      aviso,
      aoAbrir,
    });
    aviso = undefined;
    return ecra;
  }

  // ---------- As minhas aberturas ----------

  function escolherAberturas(aberturas: readonly Abertura[]): Ecra {
    const aoLigar = (nome: string, ligada: boolean) => void ligar(nome, ligada);
    return ecraAberturas({ aberturas, ativas: asAtivas(aberturas), aoLigar, aoVoltar });
  }

  function paginaDaAbertura(origem: Origem, aberturas: readonly Abertura[]): Ecra | null {
    const abertura = aberturas.find((a) => a.nome === origem.abertura);
    if (!abertura) return null;
    const ativas = asAtivas(aberturas);
    const ligada = ativas.includes(abertura);
    return ecraAbertura({
      abertura,
      progresso,
      ligada,
      aUltima: ligada && ativas.length === 1,
      aoLigar: (nova) => void ligar(abertura.nome, nova),
      aoAbrir,
      aoVoltar,
      aoApagar: aoSair,
    });
  }

  async function ligar(nome: string, ligada: boolean): Promise<void> {
    progresso.ligarAbertura(nome, ligada);
    const aberturas = todasAsAberturas();
    if (ligada && faltamOutrasRespostas(nome, aberturas, asAtivas(aberturas))) {
      const sim = await perguntar(
        'Ligar também as outras respostas a 1.e4?\n\n' +
          'São 5 linhas curtas, para quando o adversário não joga 1...e5 nem 1...c5.',
        'Ligar também',
        'Agora não',
      );
      if (sim) progresso.ligarAbertura(OUTRAS_RESPOSTAS, true);
    }
    await refrescar();
  }

  // ---------- Treinar ----------

  function treino(origem: Origem, rever: boolean, aberturas: readonly Abertura[]): Ecra | null {
    const abertura = aberturas.find((a) => a.nome === origem.abertura);
    const escolha =
      (rever && abertura && escolherRevisao(abertura, progresso)) ||
      escolher(origem, aberturas, progresso, asAtivas(aberturas));
    if (!escolha) return null;
    preferencias.ultimo = escolha.origem;
    sons.acordar();
    const repertorios = repertoriosPorAbertura(aberturas);
    return ecraLinhas({ escolha, repertorios, progresso, preferencias, sons, aoVoltar });
  }

  function definicoes(aberturas: readonly Abertura[]): Ecra {
    const linhas = aberturas.flatMap((a) => a.linhas);
    return { elemento: ecraDefinicoes({ linhas, progresso, preferencias, sons, importar, aoSair }) };
  }

  /** Volta ao início com um aviso para mostrar lá. */
  function aoSair(novo?: string): void {
    aviso = novo;
    aoVoltar();
  }

  // ---------- Os meus erros, puzzles e o treino de hoje ----------

  function osMeusErros(aberturas: readonly Abertura[]): Ecra | null {
    const erros = progresso.errosPorRever().slice(0, ERROS_DE_CADA_VEZ);
    if (erros.length === 0) return null;
    sons.acordar();
    const repertorios = repertoriosPorAbertura(aberturas);
    return ecraErros({ erros, repertorios, progresso, sons, aoVoltar, aoAcabar: aoSair });
  }

  function puzzles(): Ecra {
    sons.acordar();
    return ecraPuzzles({ progresso, sons, escolha: escolhaDePuzzles, aoVoltar });
  }

  /** O treino que ficou a meio, se for deste dia e as aberturas dele ainda estiverem ligadas. */
  function aMeio(ativas: readonly Abertura[]): SessaoDeHoje | null {
    if (!hoje || hoje.acabou || hoje.dia !== nomeDoDia()) return null;
    const ligada = (nome: string) => ativas.some((a) => a.nome === nome);
    return hoje.passos.every((p) => !('linha' in p) || ligada(p.linha.abertura)) ? hoje : null;
  }

  function oQueHaHoje(ativas: readonly Abertura[]): { titulo: string; nota: string } {
    const sessao = aMeio(ativas);
    if (sessao && sessao.feitos > 0) {
      return { titulo: 'Continuar o treino de hoje', nota: `Vais em ${sessao.feitos} de ${sessao.passos.length}.` };
    }
    if (preferencias.hojeFeito === nomeDoDia()) {
      return { titulo: 'Treino de hoje feito', nota: 'Se quiseres, podes fazer outro.' };
    }
    const passos = treinoDeHoje(ativas, progresso, { minutos: preferencias.minutos });
    return { titulo: 'Treino de hoje', nota: `Cerca de ${minutosDeHoje(passos)} minutos: ${descreverHoje(passos)}.` };
  }

  function treinarHoje(aberturas: readonly Abertura[]): Ecra {
    const ativas = asAtivas(aberturas);
    const sessao = (hoje = aMeio(ativas) ?? new SessaoDeHoje(treinoDeHoje(ativas, progresso, { minutos: preferencias.minutos }), progresso));
    const repertorios = repertoriosPorAbertura(aberturas);
    const comum = { repertorios, progresso, sons, aoVoltar };
    sons.acordar();
    return ecraHoje({
      sessao,
      criarPasso: (passo, faixa) => {
        if (passo.tipo === 'puzzle') {
          return ecraPuzzles({ progresso, sons, escolha: escolhaDePuzzles, passo: faixa, rever: passo.rever, aoVoltar });
        }
        if (passo.tipo === 'erro') {
          return ecraErros({ ...comum, erros: [passo.erro], passo: faixa, aoAcabar: aoSair });
        }
        const seguinte = { nome: faixa.ultimo ? 'Acabar' : 'Seguinte', abrir: faixa.seguinte };
        const daLinha = { ...comum, linha: passo.linha, preferencias, seguinte, passo: faixa };
        // Se entretanto a aprendeste noutro lado, já não é nova.
        return progresso.estado(passo.linha.id) === 'nova' ? ecraAprender(daLinha) : ecraTreino(daLinha);
      },
      aoAcabar: () => {
        preferencias.hojeFeito = sessao.dia;
      },
      aoVoltar,
    });
  }

  comecar();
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
