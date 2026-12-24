import type { EstadoDaLinha, Progresso } from '../progresso/progresso.ts';
import { estadoDaLinha } from '../progresso/resumo.ts';
import { ARMADILHAS } from '../niveis/corte.ts';
import type { Variante } from '../repertorio/catalogo.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { origemDaLinha } from '../treino/escolha.ts';
import { quantosCaem } from '../treino/queda.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { avisoBom, COMO_SE_SABE, jogadasDaLinha, resumoDaVariante } from './cartoes.ts';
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
  aviso?: string | undefined;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

export function ecraVariante({ variante, emPausa, progresso, aviso, aoAbrir, aoVoltar }: PedidoDaVariante): Ecra {
  const { nome, linhas } = variante;
  const { abertura, cor } = linhas[0]!;

  function botao(texto: string, linha: Linha, tipo: Pagina['tipo']): HTMLElement {
    const abrir = () => aoAbrir({ tipo, origem: origemDaLinha(linha) });
    const feito = el('button', { type: 'button', onclick: abrir }, texto);
    feito.setAttribute('aria-label', `${texto}: ${linha.nome}`);
    return feito;
  }

  /** Uma armadilha de um nível acima também aparece, mas só a treinas se a escolheres. */
  const quando = (linha: Linha) =>
    !emPausa(linha) ? quandoVolta(progresso.marcacao(linha.id)) : nome === ARMADILHAS ? `Nível ${linha.nivel}` : 'Em pausa';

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
          el('small', {}, quando(linha)),
        ),
        el('small', {}, jogadasDaLinha(linha)),
        linha.queda && el('small', {}, quantosCaem(linha.queda)),
        linha.emTroca && el('small', { className: 'inteiro' }, el('strong', {}, `${EM_TROCA}: `), linha.emTroca),
      ),
      el(
        'div',
        { className: 'botoes' },
        botao('Ver', linha, 'linha'),
        botao('Treinar', linha, 'treino'),
        linha.queda && botao('Escapar', linha, 'escapar'),
      ),
    );

  return {
    elemento: el(
      'main',
      { className: 'inicio largo' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, nome)),
      aviso && avisoBom(aviso),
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
        el('small', {}, linhas.some((l) => l.queda) ? 'Em "Escapar" jogas do outro lado, para aprenderes a não cair nela.' : COMO_SE_SABE),
      ),
      el('ul', { className: 'itens' }, ...linhas.map(cartao)),
    ),
  };
}
