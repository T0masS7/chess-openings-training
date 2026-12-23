import './estilo.css';
import type { Importada } from '../progresso/dados.ts';
import { armazemDoNavegador, Progresso } from '../progresso/progresso.ts';
import {
  carregarCatalogo,
  organizar,
  repertoriosPorAbertura,
  type Abertura,
} from '../repertorio/catalogo.ts';
import { lerImportado } from '../repertorio/pgn.ts';
import { encontrarVariante, escolher, escolherRevisao, type Origem } from '../treino/escolha.ts';
import { acompanharOAparelho, aplicarAspeto } from './aspeto.ts';
import { el } from './dom.ts';
import { ecraDefinicoes } from './ecra-definicoes.ts';
import { ecraErros } from './ecra-erros.ts';
import { ecraInicial, type VistaDoInicio } from './ecra-inicial.ts';
import { ecraLinha } from './ecra-linha.ts';
import { ecraTreino } from './ecra-treino.ts';
import { ecraVariante } from './ecra-variante.ts';
import type { PedidoDeImportacao } from './importar-pgn.ts';
import { navegacao, type Ecra, type Pagina } from './navegacao.ts';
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
  const sons = new Sons(preferencias);
  const vista: VistaDoInicio = { pesquisa: '' };
  /** Para mostrar da próxima vez que o início aparecer. */
  let aviso: string | undefined;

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
    if (texto !== importadas.texto) importadas = { texto, aberturas: progresso.importadas.flatMap(ler) };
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

  const { comecar, abrir: aoAbrir, voltar: aoVoltar, refrescar } = navegacao(app, criar);

  /** Se a página pedida já não existir (abertura apagada, por exemplo), mostra o início. */
  function criar(pagina: Pagina): Ecra {
    const aberturas = todasAsAberturas();
    return paginaPedida(pagina, aberturas) ?? { elemento: inicio(aberturas) };
  }

  function paginaPedida({ tipo, origem = {}, rever }: Pagina, aberturas: readonly Abertura[]): Ecra | null {
    if (tipo === 'treino') return treino(origem, rever ?? false, aberturas);
    if (tipo === 'erros') return osMeusErros(aberturas);
    if (tipo === 'definicoes') return definicoes(aberturas);
    const variante = encontrarVariante(origem, aberturas);
    if (!variante) return null;
    if (tipo === 'variante') return ecraVariante({ variante, progresso, aoAbrir, aoVoltar });
    const linha = variante.linhas.find((l) => l.id === origem.linha);
    if (tipo !== 'linha' || !linha) return null;
    const repertorio = repertoriosPorAbertura(aberturas).get(linha.abertura)!;
    return ecraLinha({ linha, repertorio, progresso, comBarra: preferencias.barra, aoAbrir, aoVoltar });
  }

  function inicio(aberturas: readonly Abertura[]): HTMLElement {
    const ecra = ecraInicial({
      aberturas,
      progresso,
      ultimo: preferencias.ultimo,
      vista,
      aviso,
      aoAbrir,
      aoMudar: (novo) => {
        aviso = novo;
        refrescar();
      },
    });
    aviso = undefined;
    return ecra;
  }

  function treino(origem: Origem, rever: boolean, aberturas: readonly Abertura[]): Ecra | null {
    const abertura = aberturas.find((a) => a.nome === origem.abertura);
    const escolha = (rever && abertura && escolherRevisao(abertura, progresso)) || escolher(origem, aberturas, progresso);
    if (!escolha) return null;
    preferencias.ultimo = escolha.origem;
    sons.acordar();
    const repertorios = repertoriosPorAbertura(aberturas);
    return ecraTreino({ escolha, repertorios, progresso, preferencias, sons, aoVoltar });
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

  function osMeusErros(aberturas: readonly Abertura[]): Ecra | null {
    const erros = progresso.errosPorRever().slice(0, ERROS_DE_CADA_VEZ);
    if (erros.length === 0) return null;
    sons.acordar();
    const repertorios = repertoriosPorAbertura(aberturas);
    return ecraErros({ erros, repertorios, progresso, sons, aoVoltar, aoAcabar: aoSair });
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
