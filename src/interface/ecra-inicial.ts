import type { Abertura } from '../repertorio/catalogo.ts';
import type { Linha } from '../repertorio/tipos.ts';
import type { Definicoes } from './definicoes.ts';
import { el } from './dom.ts';
import { escolhaDeNivel } from './escolha-de-nivel.ts';

const CODIGO_FONTE = 'https://github.com/T0masS7/chess-openings-training';

/** O que o utilizador escolheu treinar. */
export interface Escolha {
  titulo: string;
  linhas: readonly Linha[];
}

const contar = (n: number): string => (n === 1 ? '1 linha' : `${n} linhas`);

export function ecraInicial(
  aberturas: readonly Abertura[],
  definicoes: Definicoes,
  aoEscolher: (escolha: Escolha) => void,
): HTMLElement {
  const botao = (nome: string, titulo: string, linhas: readonly Linha[], classe = 'variante') =>
    el(
      'button',
      { className: classe, type: 'button', onclick: () => aoEscolher({ titulo, linhas }) },
      el('span', {}, nome),
      el('small', {}, contar(linhas.length)),
    );

  return el(
    'main',
    { className: 'inicio' },
    el('h1', {}, 'Treino de Aberturas'),
    el('p', { className: 'subtitulo' }, 'Escolhe o que queres treinar.'),
    botao(
      'Surpreende-me',
      'Surpreende-me',
      aberturas.flatMap((a) => a.linhas),
      'variante principal',
    ),
    ...aberturas.map((abertura) =>
      el(
        'section',
        { className: 'abertura' },
        el('h2', {}, abertura.nome),
        el('p', { className: 'lado' }, `Jogas com as ${abertura.linhas[0]!.cor}`),
        ...abertura.variantes.map((v) => botao(v.nome, `${abertura.nome}: ${v.nome}`, v.linhas)),
        abertura.variantes.length > 1 &&
          botao('Todas misturadas', `${abertura.nome}: todas`, abertura.linhas, 'variante suave'),
      ),
    ),
    el(
      'section',
      { className: 'abertura' },
      el('h2', {}, 'Força do bot'),
      el('p', { className: 'lado' }, 'Para quando continuas a partida depois da linha.'),
      escolhaDeNivel(definicoes),
    ),
    el(
      'footer',
      {},
      el('a', { href: CODIGO_FONTE, target: '_blank', rel: 'noopener noreferrer' }, 'Código-fonte'),
      ' (licença GPL-3.0)',
    ),
  );
}
