import type { Progresso } from '../progresso/progresso.ts';
import { resumir } from '../progresso/resumo.ts';
import { escreverJogadas } from '../regras/notacao.ts';
import type { Variante } from '../repertorio/catalogo.ts';
import { codigosEco, retratoDaVariante } from '../repertorio/retrato.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { ERROS_DO_ADVERSARIO } from '../treino/grupos.ts';
import { el } from './dom.ts';
import { miniTabuleiro } from './mini-tabuleiro.ts';

export const plural = (n: number): string => (n === 1 ? '1 linha' : `${n} linhas`);

export const COMO_SE_SABE = 'Uma linha fica sabida quando acertas em duas revisões seguidas, sem pistas.';

/** Uma boa notícia no cimo da página. */
export function avisoBom(texto: string): HTMLElement {
  const aviso = el('p', { className: 'aviso bom' }, texto);
  aviso.setAttribute('role', 'status');
  return aviso;
}

/** Junta o que houver, ex.: "B12 · 1.e4 c6". */
export const juntar = (...partes: (string | number | undefined)[]): string => partes.filter(Boolean).join(' · ');

/** O código ECO e as jogadas, para pôr por baixo do nome. */
export const jogadasDaLinha = ({ oficial, jogadas }: Linha): string =>
  juntar(oficial?.eco, escreverJogadas(jogadas.map((j) => j.san)));

export function barraDeProgresso(sabidas: number, total: number): HTMLElement {
  const barra = el('progress', { max: total, value: sabidas });
  barra.setAttribute('aria-label', `Linhas sabidas: ${sabidas} de ${total}`);
  return barra;
}

/** O que se sabe de uma variante sem abrir as linhas: a posição, as jogadas e como estás. */
export function resumoDaVariante(variante: Variante, progresso: Progresso, titulo: string): HTMLElement[] {
  const { nome, linhas } = variante;
  const { total, sabidas } = resumir(linhas, progresso);
  const { posicao, sans, exemplo } = retratoDaVariante(variante);
  return [
    miniTabuleiro(posicao, linhas[0]!.cor),
    el(
      'span',
      { className: 'texto' },
      el('strong', {}, titulo),
      el('small', {}, juntar(codigosEco(linhas), `${exemplo ? 'ex.: ' : ''}${escreverJogadas(sans)}`)),
      el('small', {}, ERROS_DO_ADVERSARIO.get(nome) ?? frequencia(linhas)),
      el(
        'span',
        { className: 'progresso' },
        barraDeProgresso(sabidas, total),
        el('small', {}, sabidas === total ? 'sabes tudo' : `${sabidas} de ${total}`),
      ),
    ),
  ];
}

/** Quantas vezes aparece a jogada que leva a esta variante. Vazio se não foi medida. */
function frequencia([primeira, ...outras]: readonly Linha[]): string {
  const { jogada = '', percentagem = 0 } = primeira?.frequencia ?? {};
  if (!jogada || outras.some((l) => l.frequencia?.jogada !== jogada)) return '';
  return `${jogada} em ${percentagem}% das partidas`;
}
