import type { OndeTreinar, Semana } from '../progresso/semana.ts';
import type { Pagina } from './navegacao.ts';
import { el } from './dom.ts';

const PAGINAS: Readonly<Record<OndeTreinar, { nome: string; pagina: Pagina }>> = {
  hoje: { nome: 'Treino de hoje', pagina: { tipo: 'hoje' } },
  perigo: { nome: 'O que está em perigo?', pagina: { tipo: 'perigo' } },
  castigar: { nome: 'Castiga o erro', pagina: { tipo: 'castigar' } },
  puzzles: { nome: 'Fazer puzzles', pagina: { tipo: 'puzzles' } },
  finais: { nome: 'Mates e finais', pagina: { tipo: 'finais' } },
  seguras: { nome: '10 jogadas seguras', pagina: { tipo: 'seguras' } },
  partidas: { nome: 'As minhas partidas', pagina: { tipo: 'partidas' } },
};

/** As três frases, e o botão que leva ao conselho. */
export function frasesDaSemana({ melhorou, falhas, treinar, onde }: Semana, aoAbrir: (pagina: Pagina) => void): HTMLElement[] {
  const { nome, pagina } = PAGINAS[onde];
  const frase = (titulo: string, texto: string) => el('p', {}, el('strong', {}, `${titulo} `), texto);
  return [
    frase('O que melhorou:', melhorou),
    frase('Onde falhas mais:', falhas),
    frase('O que treinar:', treinar),
    el('div', { className: 'botoes' }, el('button', { type: 'button', onclick: () => aoAbrir(pagina) }, nome)),
  ];
}
