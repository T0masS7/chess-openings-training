import type { PassoDeHoje, SessaoDeHoje } from '../treino/hoje.ts';
import { plural } from './cartoes.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { el } from './dom.ts';
import type { Ecra } from './navegacao.ts';
import { palco } from './palco.ts';
import type { Passo } from './passo.ts';

export interface PedidoDeHoje {
  sessao: SessaoDeHoje;
  /** O ecrã de um passo: uma linha, as peças em perigo, a posição de um erro ou um puzzle. */
  criarPasso(passo: PassoDeHoje, faixa: Passo): Ecra;
  aoAcabar(): void;
  aoVoltar(): void;
}

const NOMES: Record<PassoDeHoje['tipo'], string> = {
  rever: 'linha a rever',
  nova: 'linha nova',
  perigo: 'peças em perigo',
  erro: 'um erro teu',
  puzzle: 'puzzle',
};

/** "linha nova · 3 partidas tuas começaram assim". */
function nomeDe(passo: PassoDeHoje): string {
  const vezes = passo.tipo === 'nova' ? (passo.vezes ?? 0) : 0;
  if (vezes === 0) return NOMES[passo.tipo];
  return `${NOMES[passo.tipo]} · ${vezes === 1 ? '1 partida tua começou' : `${vezes} partidas tuas começaram`} assim`;
}

/** Mostra os passos um a seguir ao outro, com os mesmos ecrãs do treino e dos erros. */
export function ecraHoje({ sessao, criarPasso, aoAcabar, aoVoltar }: PedidoDeHoje): Ecra {
  const { elemento, trocar, fechar } = palco();

  function criar(): Ecra {
    const passo = sessao.atual;
    if (!passo) {
      aoAcabar();
      return { elemento: fim(sessao, aoVoltar) };
    }
    const { feitos, passos } = sessao;
    return criarPasso(passo, {
      feitos,
      total: passos.length,
      nome: nomeDe(passo),
      ultimo: feitos === passos.length - 1,
      seguinte: () => {
        // O passo conta logo, mesmo que saias enquanto o ecrã muda. Dois toques seguidos contam como um.
        sessao.feitos = feitos + 1;
        void trocar(criar);
      },
    });
  }

  return { elemento, iniciar: () => void trocar(criar), fechar };
}

function fim(sessao: SessaoDeHoje, aoVoltar: () => void): HTMLElement {
  const { linhas, sabidas, erros, aprendidos, puzzles, puzzlesCertos } = sessao.resultado;
  const linha = (texto: string) => el('li', {}, texto);
  const lista = el(
    'ul',
    {},
    linhas > 0 && linha(`Treinaste ${plural(linhas)}.`),
    sabidas > 0 && linha(sabidas === 1 ? 'Há 1 linha que passaste a saber.' : `Há ${sabidas} linhas que passaste a saber.`),
    erros > 0 && linha(`Voltaste a ${erros === 1 ? '1 erro teu' : `${erros} erros teus`}.`),
    aprendidos > 0 && linha(aprendidos === 1 ? '1 erro ficou aprendido.' : `${aprendidos} erros ficaram aprendidos.`),
    puzzles > 0 && linha(`Puzzles: ${puzzlesCertos} de ${puzzles} certos à primeira.`),
  );
  const cartao = el(
    'section',
    { className: 'cartao' },
    el('h2', {}, 'Treino de hoje feito!'),
    lista,
    el('p', { className: 'lado' }, 'Amanhã há mais. Se ainda te apetecer, joga uma partida contra o bot.'),
    el('button', { type: 'button', className: 'principal largura', onclick: aoVoltar }, 'Voltar ao início'),
  );
  cartao.setAttribute('role', 'status');
  return el('main', { className: 'inicio' }, el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, 'Treino de hoje')), cartao);
}
