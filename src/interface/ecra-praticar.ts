import type { Progresso } from '../progresso/progresso.ts';
import type { Escolha } from '../treino/escolha.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { avisoBom } from './cartoes.ts';
import { el } from './dom.ts';
import { icone, type NomeDoIcone } from './icones.ts';
import type { Ecra, Pagina } from './navegacao.ts';

export interface PedidoDePraticar {
  progresso: Progresso;
  /** O último treino que escolheste, para continuares. Null se não houver. */
  ultimo: Escolha | null;
  aviso?: string | undefined;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

/** O que podes treinar fora do treino de hoje. */
export function ecraPraticar({ progresso, ultimo, aviso, aoAbrir, aoVoltar }: PedidoDePraticar): Ecra {
  const opcao = (desenho: NomeDoIcone, titulo: string, nota: string, pagina: Pagina, disabled = false) =>
    el(
      'button',
      { type: 'button', className: 'item opcao', disabled, onclick: () => aoAbrir(pagina) },
      icone(desenho),
      el('span', { className: 'texto' }, el('strong', {}, titulo), el('small', {}, nota)),
    );

  const { total, aprendidos } = progresso.errosGuardados;
  const porRever = progresso.errosPorRever().length;
  const notaDosErros =
    total === 0
      ? 'Aparecem aqui quando errares numa partida contra o bot.'
      : `${porRever > 0 ? `${porRever} para rever.` : 'Nada para rever hoje.'} Aprendeste ${aprendidos} de ${total}.`;
  const continuar = ultimo?.origem.abertura !== undefined ? ultimo : null;

  return {
    elemento: el(
      'main',
      { className: 'inicio' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, 'Praticar')),
      aviso && avisoBom(aviso),
      el(
        'div',
        { className: 'itens' },
        opcao('erro', 'Os meus erros', notaDosErros, { tipo: 'erros' }, porRever === 0),
        continuar && opcao('jogar', 'Continuar treino', continuar.titulo, { tipo: 'treino', origem: continuar.origem }),
        opcao('misturar', 'Tudo misturado', 'Linhas das tuas aberturas, sem parar.', { tipo: 'treino', origem: {} }),
      ),
    ),
  };
}
