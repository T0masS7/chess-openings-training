import { NIVEL_DE_ORIGEM } from '../niveis/niveis.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { DURACOES, type Duracao } from '../treino/hoje.ts';
import { VERSAO } from '../versao.ts';
import { aplicarAspeto } from './aspeto.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { el } from './dom.ts';
import { escolhaDeElo } from './escolha-de-elo.ts';
import { icone } from './icones.ts';
import { importarPgn, type PedidoDeImportacao } from './importar-pgn.ts';
import { VOLUME_MINIMO, type ConjuntoDeSons, type CoresDoTabuleiro, type Preferencias, type Tema } from './preferencias.ts';
import { SONS, type Som, type Sons } from './sons.ts';

const TEMAS: readonly Opcao<Tema>[] = [
  { valor: 'auto', nome: 'Automático' },
  { valor: 'claro', nome: 'Claro' },
  { valor: 'escuro', nome: 'Escuro' },
];

const TABULEIROS: readonly Opcao<CoresDoTabuleiro>[] = [
  { valor: 'castanho', nome: 'Castanho' },
  { valor: 'verde', nome: 'Verde' },
  { valor: 'azul', nome: 'Azul' },
  { valor: 'cinzento', nome: 'Cinzento' },
];

const MINUTOS: readonly Opcao<Duracao>[] = DURACOES.map((valor) => ({ valor, nome: `${valor} min` }));

const MADEIRAS: readonly Opcao<ConjuntoDeSons>[] = [
  { valor: 'seca', nome: 'Madeira seca' },
  { valor: 'cheia', nome: 'Madeira cheia' },
];

const SOM: readonly Opcao<boolean>[] = [
  { valor: false, nome: 'Desligados' },
  { valor: true, nome: 'Ligados' },
];

const BARRA: readonly Opcao<boolean>[] = [
  { valor: false, nome: 'Desligada' },
  { valor: true, nome: 'Ligada' },
];

const NOMES_DOS_SONS: Record<Som, string> = {
  jogada: 'Jogada',
  captura: 'Captura',
  xeque: 'Xeque',
  roque: 'Roque',
  promocao: 'Promoção',
  erro: 'Erro',
  fim: 'Fim',
};

interface Opcao<T> {
  valor: T;
  nome: string;
}

export interface PedidoDeDefinicoes {
  progresso: Progresso;
  preferencias: Preferencias;
  sons: Sons;
  importar: PedidoDeImportacao;
  aoMudarNivel(): void;
  aoSair(aviso?: string): void;
}

export function ecraDefinicoes({
  progresso,
  preferencias,
  sons,
  importar,
  aoMudarNivel,
  aoSair,
}: PedidoDeDefinicoes): HTMLElement {
  return el(
    'main',
    { className: 'inicio' },
    el('header', {}, botaoVoltar(() => aoSair()), el('h1', {}, 'Definições')),
    el(
      'section',
      { className: 'cartao' },
      el('h2', {}, 'Treino de hoje'),
      el(
        'div',
        { className: 'titulo-com-botao' },
        el('p', {}, 'O teu nível: ', el('strong', {}, String(progresso.nivelDasLinhas ?? NIVEL_DE_ORIGEM))),
        el('button', { type: 'button', onclick: aoMudarNivel }, 'Mudar'),
      ),
      escolha('Quanto tempo por dia', MINUTOS, preferencias.minutos, (minutos) => (preferencias.minutos = minutos)),
      el('p', { className: 'nota' }, 'Uns 10 minutos todos os dias ensinam mais do que uma hora ao domingo.'),
    ),
    el(
      'section',
      { className: 'cartao' },
      el('h2', {}, 'Aspeto'),
      escolha('Tema', TEMAS, preferencias.tema, (tema) => {
        preferencias.tema = tema;
        aplicarAspeto(preferencias);
      }),
      escolha(
        'Cores do tabuleiro',
        TABULEIROS,
        preferencias.tabuleiro,
        (tabuleiro) => {
          preferencias.tabuleiro = tabuleiro;
          aplicarAspeto(preferencias);
        },
        (tabuleiro) => {
          const amostra = el('span', { className: 'amostra' });
          amostra.dataset['tabuleiro'] = tabuleiro;
          return amostra;
        },
      ),
      escolha('Barra de vantagem', BARRA, preferencias.barra, (barra) => (preferencias.barra = barra)),
      el('p', { className: 'nota' }, 'Mostra ao lado do tabuleiro quem está melhor. Nunca diz qual é a jogada certa.'),
    ),
    el(
      'section',
      { className: 'cartao' },
      el('h2', {}, 'Sons'),
      escolha('Durante o treino', SOM, preferencias.som, (som) => {
        preferencias.som = som;
        sons.tocar('jogada');
      }),
      escolha('Madeira', MADEIRAS, preferencias.conjunto, (conjunto) => {
        preferencias.conjunto = conjunto;
        sons.ouvir('jogada');
      }),
      escolhaDoVolume(preferencias, sons),
      ouvirOsSons(sons),
    ),
    el(
      'section',
      { className: 'cartao' },
      el('h2', {}, 'Força do bot'),
      el('p', { className: 'lado' }, 'Para quando continuas a partida depois da linha.'),
      escolhaDeElo(progresso),
    ),
    el(
      'section',
      { className: 'cartao' },
      el('h2', {}, 'A tua abertura'),
      el('p', { className: 'lado' }, 'Junta um PGN teu, por exemplo um estudo do Lichess.'),
      el(
        'div',
        { className: 'botoes' },
        el(
          'button',
          {
            type: 'button',
            onclick: async () => {
              const feito = await importarPgn(importar);
              if (feito) aoSair(feito);
            },
          },
          'Importar PGN',
        ),
      ),
    ),
    el('footer', {}, `Versão ${VERSAO}`),
  );
}

function escolhaDoVolume(preferencias: Preferencias, sons: Sons): HTMLElement {
  const valor = el('strong', {}, `${preferencias.volume}%`);
  const barra = el('input', {
    type: 'range',
    min: String(VOLUME_MINIMO),
    max: '100',
    step: '5',
    value: String(preferencias.volume),
    oninput: () => {
      preferencias.volume = barra.valueAsNumber;
      valor.textContent = `${preferencias.volume}%`;
    },
    // Ao largar, toca uma jogada para ouvires como ficou.
    onchange: () => sons.ouvir('jogada'),
  });
  barra.setAttribute('aria-label', 'Volume dos sons');
  return el('div', { className: 'nivel' }, el('p', {}, 'Volume: ', valor), barra);
}

/** Um botão por som. Tocam mesmo com os sons desligados, para poderes experimentar. */
function ouvirOsSons(sons: Sons): HTMLElement {
  const botoes = SONS.map((som) => {
    const botao = el('button', { type: 'button', onclick: () => sons.ouvir(som) }, icone('som'), NOMES_DOS_SONS[som]);
    botao.setAttribute('aria-label', `Ouvir: ${NOMES_DOS_SONS[som]}`);
    return botao;
  });
  return el(
    'div',
    { className: 'escolha' },
    el('p', { className: 'lado' }, 'Toca para ouvir'),
    el('div', { className: 'opcoes sons' }, ...botoes),
  );
}

/** Uma fila de botões em que só um fica escolhido. */
function escolha<T>(
  titulo: string,
  opcoes: readonly Opcao<T>[],
  inicial: T,
  aoEscolher: (valor: T) => void,
  desenho?: (valor: T) => HTMLElement,
): HTMLElement {
  const botoes = opcoes.map(({ valor, nome }) =>
    el(
      'button',
      {
        type: 'button',
        onclick: () => {
          marcar(valor);
          aoEscolher(valor);
        },
      },
      desenho?.(valor),
      nome,
    ),
  );
  const marcar = (valor: T) =>
    botoes.forEach((b, i) => b.setAttribute('aria-pressed', String(opcoes[i]!.valor === valor)));
  marcar(inicial);

  const grupo = el(
    'div',
    { className: 'escolha' },
    el('p', { className: 'lado' }, titulo),
    el('div', { className: opcoes.length === 4 ? 'opcoes aos-pares' : opcoes.length === 3 ? 'opcoes a-tres' : 'opcoes' }, ...botoes),
  );
  grupo.setAttribute('role', 'group');
  grupo.setAttribute('aria-label', titulo);
  return grupo;
}
