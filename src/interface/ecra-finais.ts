import type { Nivel } from '../niveis/niveis.ts';
import { FINAIS, type Final, type Objetivo } from '../praticar/finais.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { el } from './dom.ts';
import { icone } from './icones.ts';
import type { Ecra, Pagina } from './navegacao.ts';

const O_QUE_FAZER: Record<Objetivo, string> = {
  mate: 'Dá xeque-mate.',
  promover: 'Faz uma dama.',
  empatar: 'Consegue o empate.',
};

export interface PedidoDosFinais {
  progresso: Progresso;
  nivel: Nivel;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

/** A lista dos finais. Os de um nível acima do teu também se podem abrir, mas vêm à parte. */
export function ecraFinais({ progresso, nivel, aoAbrir, aoVoltar }: PedidoDosFinais): Ecra {
  const opcao = ({ id, nome, objetivo }: Final) => {
    const vezes = progresso.recorde(`final-${id}`);
    const feito = vezes > 0 ? `Já conseguiste ${vezes === 1 ? '1 vez' : `${vezes} vezes`}.` : 'Ainda não conseguiste.';
    return el(
      'button',
      { type: 'button', className: 'item opcao', onclick: () => aoAbrir({ tipo: 'final', id }) },
      icone(vezes > 0 ? 'certo' : 'final'),
      el('span', { className: 'texto' }, el('strong', {}, nome), el('small', {}, `${O_QUE_FAZER[objetivo]} ${feito}`)),
    );
  };
  const grupo = (titulo: string, finais: readonly Final[]) =>
    finais.length > 0
      ? [el('h2', { className: 'grupo' }, titulo), el('div', { className: 'itens' }, ...finais.map(opcao))]
      : [];

  return {
    elemento: el(
      'main',
      { className: 'inicio' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, 'Finais')),
      el(
        'p',
        { className: 'lado' },
        'Poucas peças, contra o motor. Quem sabe isto não deixa fugir partidas já ganhas.',
      ),
      ...grupo('Para o teu nível', FINAIS.filter((f) => f.nivel <= nivel)),
      ...grupo('Mais tarde', FINAIS.filter((f) => f.nivel > nivel)),
    ),
  };
}
