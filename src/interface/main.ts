import './estilo.css';
import { carregarCatalogo, repertoriosPorAbertura } from '../repertorio/catalogo.ts';
import { el } from './dom.ts';
import { ecraInicial } from './ecra-inicial.ts';
import { ecraTreino } from './ecra-treino.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;

try {
  const aberturas = carregarCatalogo();
  const repertorios = repertoriosPorAbertura(aberturas);
  const abrirInicio = (): void =>
    app.replaceChildren(
      ecraInicial(aberturas, (escolha) => {
        const treino = ecraTreino(escolha, repertorios, abrirInicio);
        app.replaceChildren(treino.elemento);
        treino.iniciar();
      }),
    );
  abrirInicio();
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
