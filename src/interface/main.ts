import './estilo.css';
import { armazemDoNavegador, Progresso } from '../progresso/progresso.ts';
import { carregarCatalogo, repertoriosPorAbertura } from '../repertorio/catalogo.ts';
import { el } from './dom.ts';
import { ecraInicial, type Escolha } from './ecra-inicial.ts';
import { ecraTreino } from './ecra-treino.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;

try {
  const aberturas = carregarCatalogo();
  const repertorios = repertoriosPorAbertura(aberturas);
  const progresso = new Progresso(armazemDoNavegador);

  const abrirInicio = (aviso?: string): void =>
    app.replaceChildren(ecraInicial(aberturas, progresso, abrirTreino, abrirInicio, aviso));

  const abrirTreino = (escolha: Escolha): void => {
    const treino = ecraTreino(escolha, repertorios, progresso, () => abrirInicio());
    app.replaceChildren(treino.elemento);
    treino.iniciar();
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
