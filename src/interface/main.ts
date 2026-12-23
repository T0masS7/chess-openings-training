import './estilo.css';
import { carregarCatalogo, repertoriosPorAbertura } from '../repertorio/catalogo.ts';
import type { Definicoes } from './definicoes.ts';
import { el } from './dom.ts';
import { ecraInicial } from './ecra-inicial.ts';
import { ecraTreino } from './ecra-treino.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;

try {
  const aberturas = carregarCatalogo();
  const repertorios = repertoriosPorAbertura(aberturas);
  const definicoes: Definicoes = { nivel: 1 };
  const abrirInicio = (): void =>
    app.replaceChildren(
      ecraInicial(aberturas, definicoes, (escolha) => {
        const treino = ecraTreino(escolha, repertorios, definicoes, abrirInicio);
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
