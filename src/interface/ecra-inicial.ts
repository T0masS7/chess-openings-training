import type { Progresso } from '../progresso/progresso.ts';
import { resumir } from '../progresso/resumo.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { COMUM } from '../treino/entrada.ts';
import { escolher, escolherRevisao, type Escolha, type Origem } from '../treino/escolha.ts';
import { el } from './dom.ts';
import { icone } from './icones.ts';
import { perguntar } from './pergunta.ts';

const CODIGO_FONTE = 'https://github.com/T0masS7/chess-openings-training';

export interface PedidoDoInicio {
  aberturas: readonly Abertura[];
  progresso: Progresso;
  /** O último treino, para continuar. */
  ultimo: Origem | null;
  aviso?: string | undefined;
  aoEscolher(escolha: Escolha): void;
  aoAbrirDefinicoes(): void;
  /** Alguma coisa mudou: mostrar o início outra vez, com este aviso. */
  aoMudar(aviso: string): void;
}

export function ecraInicial({
  aberturas,
  progresso,
  ultimo,
  aviso,
  aoEscolher,
  aoAbrirDefinicoes,
  aoMudar,
}: PedidoDoInicio): HTMLElement {
  const definicoes = el(
    'button',
    { type: 'button', className: 'redondo', title: 'Definições', onclick: aoAbrirDefinicoes },
    icone('definicoes'),
  );
  definicoes.setAttribute('aria-label', 'Definições');

  /** Botão que começa um treino. */
  const treinar = (texto: string, escolha: Escolha, className = '') =>
    el('button', { type: 'button', className, onclick: () => aoEscolher(escolha) }, texto);

  function continuar(): HTMLElement {
    // Se a abertura tiver sido apagada entretanto, treina-se tudo.
    const escolha = (ultimo && escolher(ultimo, aberturas, progresso)) ?? escolher({}, aberturas, progresso)!;
    const grande = el(
      'button',
      { type: 'button', className: 'principal continuar', onclick: () => aoEscolher(escolha) },
      icone('jogar'),
      el(
        'span',
        {},
        el('strong', {}, ultimo ? 'Continuar treino' : 'Começar a treinar'),
        el('small', {}, escolha.titulo),
      ),
    );
    return grande;
  }

  function cartao(abertura: Abertura): HTMLElement {
    const { nome, linhas, variantes, importada } = abertura;
    const { total, sabidas } = resumir(linhas, progresso);
    const revisao = escolherRevisao(abertura, progresso);
    const { cor } = linhas[0]!;

    const barra = el('progress', { max: total, value: sabidas });
    barra.setAttribute('aria-label', `Linhas sabidas: ${sabidas} de ${total}`);

    return el(
      'section',
      { className: 'cartao' },
      el('h2', {}, el('span', { className: `peao ${cor}` }), nome),
      el('p', { className: 'lado' }, `Jogas com as ${cor}. Sabes ${sabidas} de ${plural(total)}.`),
      barra,
      el(
        'div',
        { className: 'botoes' },
        treinar('Treinar', escolher({ abertura: nome }, aberturas, progresso)!),
        revisao && treinar(`Rever ${revisao.linhas().length}`, revisao),
      ),
      variantes.length > 1 &&
        el(
          'details',
          {},
          el('summary', {}, `Variantes (${variantes.length})`),
          linhas.some((l) => l.frequencia) &&
            el(
              'p',
              { className: 'nota' },
              'Ao treinar a abertura toda, as linhas novas entram aos poucos: primeiro as mais comuns, no fim as raras. Aqui podes escolher já qualquer uma.',
            ),
          ...variantes.map((v) => variante(nome, v.nome, v.linhas)),
        ),
      importada !== undefined &&
        el(
          'button',
          { type: 'button', className: 'discreto', onclick: () => void apagar(importada) },
          'Apagar esta abertura',
        ),
    );
  }

  function variante(abertura: string, nome: string, linhas: readonly Linha[]): HTMLElement {
    const { total, sabidas, aRever } = resumir(linhas, progresso);
    const estado =
      sabidas === total ? 'sabes tudo' : sabidas > 0 || aRever.length > 0 ? `${sabidas} de ${total}` : plural(total);
    return el(
      'button',
      {
        type: 'button',
        className: 'variante',
        onclick: () => aoEscolher(escolher({ abertura, variante: nome }, aberturas, progresso)!),
      },
      el('span', {}, nome, el('small', {}, frequencia(linhas))),
      el('small', {}, estado),
    );
  }

  async function apagar(nome: string): Promise<void> {
    const sim = await perguntar(`Apagar "${nome}" deste aparelho?`, 'Apagar');
    if (!sim) return;
    progresso.apagarImportada(nome);
    aoMudar(`Apaguei "${nome}".`);
  }

  const offline = el('p', {});
  // Só fica pronto depois de tudo estar guardado no aparelho.
  void navigator.serviceWorker?.ready.then(() => (offline.textContent = 'Pronta a funcionar sem internet.'));

  return el(
    'main',
    { className: 'inicio' },
    el('header', {}, el('h1', {}, 'Treino de Aberturas'), definicoes),
    aviso && comEstado(el('p', { className: 'aviso bom' }, aviso)),
    progresso.aviso && el('p', { className: 'aviso' }, progresso.aviso),
    continuar(),
    el('div', { className: 'cartoes' }, ...aberturas.map(cartao)),
    el(
      'button',
      { type: 'button', className: 'variante', onclick: () => aoEscolher(escolher({}, aberturas, progresso)!) },
      el('span', {}, 'Surpreende-me'),
      el('small', {}, 'tudo misturado'),
    ),
    el(
      'footer',
      {},
      el('a', { href: CODIGO_FONTE, target: '_blank', rel: 'noopener noreferrer' }, 'Código-fonte'),
      ' (licença GPL-3.0)',
      offline,
    ),
  );
}

/** Quantas vezes aparece a jogada que leva a esta variante. Vazio se não foi medida. */
function frequencia([primeira, ...outras]: readonly Linha[]): string {
  const { jogada = '', percentagem = 0 } = primeira?.frequencia ?? {};
  if (!jogada || outras.some((l) => l.frequencia?.jogada !== jogada)) return '';
  return `${jogada}: ${percentagem}% das partidas${percentagem < COMUM ? ' (rara)' : ''}`;
}

const plural = (n: number): string => (n === 1 ? '1 linha' : `${n} linhas`);

function comEstado(elemento: HTMLElement): HTMLElement {
  elemento.setAttribute('role', 'status');
  return elemento;
}
