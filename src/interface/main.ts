import './estilo.css';
import { armazemDoNavegador, Progresso } from '../progresso/progresso.ts';
import {
  carregarCatalogo,
  organizar,
  repertoriosPorAbertura,
  type Abertura,
} from '../repertorio/catalogo.ts';
import { lerImportado } from '../repertorio/pgn.ts';
import type { Escolha } from '../treino/escolha.ts';
import { acompanharOAparelho, aplicarAspeto } from './aspeto.ts';
import { el } from './dom.ts';
import { ecraDefinicoes } from './ecra-definicoes.ts';
import { ecraInicial, type VistaDoInicio } from './ecra-inicial.ts';
import { ecraTreino } from './ecra-treino.ts';
import type { PedidoDeImportacao } from './importar-pgn.ts';
import { Preferencias } from './preferencias.ts';
import { Sons } from './sons.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;

const preferencias = new Preferencias(armazemDoNavegador);
aplicarAspeto(preferencias);
acompanharOAparelho(preferencias);

try {
  const daApp = carregarCatalogo();
  const progresso = new Progresso(armazemDoNavegador);
  const sons = new Sons(preferencias);
  const vista: VistaDoInicio = { pesquisa: '' };

  const importar: PedidoDeImportacao = {
    reservados: new Set(daApp.map((a) => a.nome)),
    existe: (nome) => progresso.importadas.some((i) => i.nome === nome),
    guardar: (nova) => progresso.guardarImportada(nova),
  };

  /** As aberturas da app e as que o utilizador importou. */
  function todasAsAberturas(): Abertura[] {
    const importadas = progresso.importadas.flatMap(({ nome, pgn, cor }) => {
      try {
        return organizar(lerImportado(pgn, nome, cor).linhas).map((a) => ({ ...a, importada: nome }));
      } catch (erro) {
        // Um PGN estragado não pode impedir a app de abrir.
        console.error(`Não consegui ler "${nome}".`, erro);
        return [];
      }
    });
    return [...daApp, ...importadas];
  }

  function mostrar(ecra: HTMLElement): void {
    app.replaceChildren(ecra);
    window.scrollTo(0, 0);
  }

  function abrirInicio(aviso?: string): void {
    const aberturas = todasAsAberturas();
    mostrar(
      ecraInicial({
        aberturas,
        progresso,
        ultimo: preferencias.ultimo,
        vista,
        aviso,
        aoEscolher: (escolha) => abrirTreino(escolha, aberturas),
        aoAbrirDefinicoes: () => abrirDefinicoes(aberturas),
        aoMudar: abrirInicio,
      }),
    );
  }

  function abrirTreino(escolha: Escolha, aberturas: readonly Abertura[]): void {
    preferencias.ultimo = escolha.origem;
    sons.acordar();
    const treino = ecraTreino({
      escolha,
      repertorios: repertoriosPorAbertura(aberturas),
      progresso,
      preferencias,
      sons,
      aoSair: () => abrirInicio(),
    });
    mostrar(treino.elemento);
    treino.iniciar();
  }

  function abrirDefinicoes(aberturas: readonly Abertura[]): void {
    const linhas = aberturas.flatMap((a) => a.linhas);
    mostrar(ecraDefinicoes({ linhas, progresso, preferencias, sons, importar, aoSair: abrirInicio }));
  }

  abrirInicio();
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
