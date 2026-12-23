import './estilo.css';
import { armazemDoNavegador, Progresso } from '../progresso/progresso.ts';
import {
  carregarCatalogo,
  organizar,
  repertoriosPorAbertura,
  type Abertura,
} from '../repertorio/catalogo.ts';
import { lerImportado } from '../repertorio/pgn.ts';
import { el } from './dom.ts';
import { ecraInicial, type Escolha } from './ecra-inicial.ts';
import { ecraTreino } from './ecra-treino.ts';
import type { PedidoDeImportacao } from './importar-pgn.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;

try {
  const daApp = carregarCatalogo();
  const progresso = new Progresso(armazemDoNavegador);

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

  const abrirInicio = (aviso?: string): void => {
    const aberturas = todasAsAberturas();
    const repertorios = repertoriosPorAbertura(aberturas);
    const abrirTreino = (escolha: Escolha): void => {
      const treino = ecraTreino(escolha, repertorios, progresso, () => abrirInicio());
      app.replaceChildren(treino.elemento);
      treino.iniciar();
    };
    app.replaceChildren(ecraInicial(aberturas, progresso, importar, abrirTreino, abrirInicio, aviso));
    window.scrollTo(0, 0);
  };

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
