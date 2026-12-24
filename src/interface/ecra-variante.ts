import type { EstadoDaLinha, Progresso } from '../progresso/progresso.ts';
import { estadoDaLinha } from '../progresso/resumo.ts';
import type { Variante } from '../repertorio/catalogo.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { origemDaLinha } from '../treino/escolha.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { COMO_SE_SABE, jogadasDaLinha, resumoDaVariante } from './cartoes.ts';
import { quandoVolta } from './datas.ts';
import { EM_TROCA } from './detalhes-da-linha.ts';
import { el } from './dom.ts';
import { miniTabuleiro } from './mini-tabuleiro.ts';
import type { Ecra, Pagina } from './navegacao.ts';

const ESTADOS: Record<EstadoDaLinha, string> = { nova: 'Nova', 'a-treinar': 'A aprender', sabida: 'Sabida' };

/** O estado em texto e cor, para não depender só da cor. */
export const etiquetaDoEstado = (estado: EstadoDaLinha): HTMLElement =>
  el('span', { className: `estado ${estado}` }, ESTADOS[estado]);

export interface PedidoDaVariante {
  variante: Variante;
  /** É de um nível acima do teu e não entra no treino de hoje? */
  emPausa(linha: Linha): boolean;
  progresso: Progresso;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

export function ecraVariante({ variante, emPausa, progresso, aoAbrir, aoVoltar }: PedidoDaVariante): Ecra {
  const { nome, linhas } = variante;
  const { abertura, cor } = linhas[0]!;

  function botao(texto: string, linha: Linha, tipo: Pagina['tipo']): HTMLElement {
    const abrir = () => aoAbrir({ tipo, origem: origemDaLinha(linha) });
    const feito = el('button', { type: 'button', onclick: abrir }, texto);
    feito.setAttribute('aria-label', `${texto}: ${linha.nome}`);
    return feito;
  }

  const cartao = (linha: Linha) =>
    el(
      'li',
      { className: 'item' },
      miniTabuleiro(linha.final, cor),
      el(
        'div',
        { className: 'texto' },
        el('strong', {}, linha.nome),
        el(
          'span',
          { className: 'como-esta' },
          etiquetaDoEstado(estadoDaLinha(linha, progresso)),
          el('small', {}, emPausa(linha) ? 'Em pausa' : quandoVolta(progresso.marcacao(linha.id))),
        ),
        el('small', {}, jogadasDaLinha(linha)),
        linha.emTroca && el('small', { className: 'inteiro' }, el('strong', {}, `${EM_TROCA}: `), linha.emTroca),
      ),
      el(
        'div',
        { className: 'botoes' },
        botao('Ver', linha, 'linha'),
        botao('Treinar', linha, 'treino'),
      ),
    );

  return {
    elemento: el(
      'main',
      { className: 'inicio largo' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, nome)),
      el(
        'section',
        { className: 'cartao baixo' },
        el('div', { className: 'resumo' }, ...resumoDaVariante(variante, progresso, `${abertura}, com as ${cor}`)),
        el(
          'button',
          {
            type: 'button',
            className: 'principal largura',
            onclick: () => aoAbrir({ tipo: 'treino', origem: { abertura, variante: nome } }),
          },
          linhas.length === 1 ? 'Treinar' : `Treinar as ${linhas.length} linhas`,
        ),
      ),
      el(
        'h2',
        { className: 'grupo' },
        linhas.length === 1 ? 'A linha' : 'As linhas',
        el('small', {}, COMO_SE_SABE),
      ),
      el('ul', { className: 'itens' }, ...linhas.map(cartao)),
    ),
  };
}
