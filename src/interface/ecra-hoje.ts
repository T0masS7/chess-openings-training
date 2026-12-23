import type { PassoDeHoje, SessaoDeHoje } from '../treino/hoje.ts';
import { plural } from './cartoes.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { el } from './dom.ts';
import type { Ecra } from './navegacao.ts';
import type { Passo } from './passo.ts';

export interface PedidoDeHoje {
  sessao: SessaoDeHoje;
  /** O ecrã de um passo: uma linha, a posição de um erro ou um puzzle. */
  criarPasso(passo: PassoDeHoje, faixa: Passo): Ecra;
  aoAcabar(): void;
  aoVoltar(): void;
}

const NOMES: Record<PassoDeHoje['tipo'], string> = {
  rever: 'linha a rever',
  nova: 'linha nova, usa a Pista',
  'outra-vez': 'a linha nova, outra vez',
  erro: 'um erro teu',
  puzzle: 'puzzle',
};

/** Mostra os passos um a seguir ao outro, com os mesmos ecrãs do treino e dos erros. */
export function ecraHoje({ sessao, criarPasso, aoAcabar, aoVoltar }: PedidoDeHoje): Ecra {
  const elemento = el('div', {});
  let ecra: Ecra | null = null;
  let aMudar = false;
  let saiu = false;

  async function seguinte(): Promise<void> {
    if (aMudar || saiu) return; // Dois toques seguidos não podem saltar um passo.
    aMudar = true;
    sessao.feitos++;
    await ecra?.fechar?.();
    aMudar = false;
    if (!saiu) mostrar();
  }

  function mostrar(): void {
    const passo = sessao.atual;
    if (!passo) {
      aoAcabar();
      ecra = { elemento: fim(sessao, aoVoltar) };
    } else {
      const { feitos, passos } = sessao;
      ecra = criarPasso(passo, {
        feitos,
        total: passos.length,
        nome: NOMES[passo.tipo],
        ultimo: feitos === passos.length - 1,
        seguinte: () => void seguinte(),
      });
    }
    elemento.replaceChildren(ecra.elemento);
    window.scrollTo(0, 0);
    ecra.iniciar?.();
  }

  return {
    elemento,
    iniciar: mostrar,
    fechar: async () => {
      saiu = true;
      // A mudar de passo, o ecrã anterior já se está a fechar sozinho.
      if (!aMudar) await ecra?.fechar?.();
    },
  };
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
