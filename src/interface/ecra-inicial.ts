import type { Abertura } from '../repertorio/catalogo.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { el } from './dom.ts';
import { escolhaDeNivel } from './escolha-de-nivel.ts';
import { painelProgresso } from './painel-progresso.ts';

const CODIGO_FONTE = 'https://github.com/T0masS7/chess-openings-training';

/** O que o utilizador escolheu treinar. */
export interface Escolha {
  titulo: string;
  linhas: readonly Linha[];
}


export function ecraInicial(
  aberturas: readonly Abertura[],
  progresso: Progresso,
  aoEscolher: (escolha: Escolha) => void,
  aoMudar: (aviso: string) => void,
  aviso?: string,
): HTMLElement {
  const todas = aberturas.flatMap((a) => a.linhas);

  function contar(linhas: readonly Linha[]): string {
    const sabidas = linhas.filter((l) => progresso.estado(l.id) === 'sabida').length;
    const total = linhas.length === 1 ? '1 linha' : `${linhas.length} linhas`;
    return sabidas === 0 ? total : `${total}, sabes ${sabidas}`;
  }

  const botao = (nome: string, titulo: string, linhas: readonly Linha[], classe = 'variante') =>
    el(
      'button',
      { className: classe, type: 'button', onclick: () => aoEscolher({ titulo, linhas }) },
      el('span', {}, nome),
      el('small', {}, contar(linhas)),
    );

  const offline = el('p', {});
  // Só fica pronto depois de tudo estar guardado no aparelho.
  void navigator.serviceWorker?.ready.then(() => (offline.textContent = 'Pronta a funcionar sem internet.'));

  return el(
    'main',
    { className: 'inicio' },
    el('h1', {}, 'Treino de Aberturas'),
    el('p', { className: 'subtitulo' }, 'Escolhe o que queres treinar.'),
    aviso && el('p', { className: 'aviso bom' }, aviso),
    progresso.aviso && el('p', { className: 'aviso' }, progresso.aviso),
    botao('Surpreende-me', 'Surpreende-me', todas, 'variante principal'),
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
      escolhaDeNivel(progresso),
    ),
    painelProgresso(progresso, todas, aoMudar),
    el(
      'footer',
      {},
      el('a', { href: CODIGO_FONTE, target: '_blank', rel: 'noopener noreferrer' }, 'Código-fonte'),
      ' (licença GPL-3.0)',
      offline,
    ),
  );
}
