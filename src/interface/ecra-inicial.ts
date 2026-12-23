import type { Progresso } from '../progresso/progresso.ts';
import { resumir } from '../progresso/resumo.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import { pesquisar } from '../repertorio/pesquisa.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { escolher, origemDaLinha, type Origem } from '../treino/escolha.ts';
import { barraDeProgresso, jogadasDaLinha, plural } from './cartoes.ts';
import { el } from './dom.ts';
import { icone, type NomeDoIcone } from './icones.ts';
import { miniTabuleiro } from './mini-tabuleiro.ts';
import type { Pagina } from './navegacao.ts';

const CODIGO_FONTE = 'https://github.com/T0masS7/chess-openings-training';
const MAX_RESULTADOS = 30;

/** O que estava aberto no início, para ficar igual quando voltas. */
export interface VistaDoInicio {
  /** A lista das aberturas desligadas está aberta. */
  outras: boolean;
  pesquisa: string;
}

export interface PedidoDoInicio {
  aberturas: readonly Abertura[];
  /** As que entram no treino de hoje e em "tudo misturado". */
  ativas: readonly Abertura[];
  progresso: Progresso;
  /** O último treino, para continuar. */
  ultimo: Origem | null;
  /** O que diz o botão do treino de hoje. */
  hoje: { titulo: string; nota: string };
  /** Vai sendo atualizada à medida que mexes. */
  vista: VistaDoInicio;
  aviso?: string | undefined;
  aoAbrir(pagina: Pagina): void;
}

export function ecraInicial({
  aberturas,
  ativas,
  progresso,
  ultimo,
  hoje,
  vista,
  aviso,
  aoAbrir,
}: PedidoDoInicio): HTMLElement {
  const definicoes = el(
    'button',
    { type: 'button', className: 'redondo', title: 'Definições', onclick: () => aoAbrir({ tipo: 'definicoes' }) },
    icone('definicoes'),
  );
  definicoes.setAttribute('aria-label', 'Definições');

  const grande = (desenho: NomeDoIcone, titulo: string, nota: string, pagina: Pagina, className = '') =>
    el(
      'button',
      { type: 'button', className: `continuar ${className}`, onclick: () => aoAbrir(pagina) },
      icone(desenho),
      el('span', {}, el('strong', {}, titulo), el('small', {}, nota)),
    );

  /** Só aparece depois do primeiro erro guardado. */
  function osMeusErros(): HTMLElement | null {
    const { total, aprendidos } = progresso.errosGuardados;
    if (total === 0) return null;
    const porRever = progresso.errosPorRever().length;
    const nota = `Aprendeste ${aprendidos} de ${total}.`;
    return porRever > 0
      ? grande('erro', 'Os meus erros', `${porRever} para rever. ${nota}`, { tipo: 'erros' })
      : el('p', { className: 'lado' }, `Os meus erros: nada para rever hoje. ${nota}`);
  }

  function osPuzzles(): HTMLElement {
    const { nivel, feitos, certos } = progresso.puzzles;
    const porRever = progresso.puzzlesPorRever().length;
    const nota = [
      porRever > 0 && `${porRever} para rever.`,
      feitos > 0 ? `Acertaste ${certos} de ${feitos} à primeira.` : 'Mates, garfos, cravadas e peças soltas.',
    ];
    return grande('puzzle', `Puzzles · nível ${nivel}`, nota.filter(Boolean).join(' '), { tipo: 'puzzles' });
  }

  function comecar(): HTMLElement {
    // Se a abertura tiver sido apagada entretanto, treina-se tudo.
    const anterior = ultimo && escolher(ultimo, aberturas, progresso);
    const { titulo, origem } = anterior ?? escolher({}, aberturas, progresso, ativas)!;
    return el(
      'div',
      { className: 'comecar' },
      grande('hoje', hoje.titulo, hoje.nota, { tipo: 'hoje' }, 'principal'),
      grande('jogar', anterior ? 'Continuar treino' : 'Treinar à vontade', titulo, { tipo: 'treino', origem }),
      osPuzzles(),
      osMeusErros(),
      // Só aparece quando faz alguma coisa diferente do botão grande.
      origem.abertura !== undefined &&
        el(
          'button',
          { type: 'button', className: 'ligacao', onclick: () => aoAbrir({ tipo: 'treino', origem: {} }) },
          'ou treinar tudo misturado',
        ),
    );
  }

  // ---------- Pesquisa ----------

  const todas = aberturas.flatMap((a) => a.linhas);
  const caixa = el('input', {
    type: 'search',
    className: 'pesquisa',
    placeholder: 'Nome, ECO ou jogada (ex.: 2.Cf3)',
    value: vista.pesquisa,
    autocomplete: 'off',
    spellcheck: false,
    oninput: () => {
      vista.pesquisa = caixa.value;
      mostrarCorpo();
    },
  });
  caixa.setAttribute('aria-label', 'Pesquisar linhas por nome, código ECO ou jogada');
  caixa.setAttribute('enterkeyhint', 'search');
  const contagem = el('p', { className: 'lado' });
  contagem.setAttribute('role', 'status');

  function resultados(): HTMLElement {
    const achadas = pesquisar(todas, vista.pesquisa);
    contagem.textContent =
      achadas.length === 0
        ? 'Não encontrei nenhuma linha. Experimenta um nome (Tal), um código (B12) ou uma jogada (2.Cf3).'
        : achadas.length > MAX_RESULTADOS
          ? `${plural(achadas.length)}. Mostro as primeiras ${MAX_RESULTADOS}.`
          : plural(achadas.length);
    return el('div', { className: 'itens' }, ...achadas.slice(0, MAX_RESULTADOS).map(resultado));
  }

  function resultado(linha: Linha): HTMLElement {
    const { abertura, variante, nome, cor, final } = linha;
    const abrir = () => aoAbrir({ tipo: 'linha', origem: origemDaLinha(linha) });
    return el(
      'button',
      { type: 'button', className: 'item', onclick: abrir },
      miniTabuleiro(final, cor),
      el(
        'span',
        { className: 'texto' },
        el('strong', {}, nome),
        el('small', {}, `${abertura}: ${variante}`),
        el('small', {}, jogadasDaLinha(linha)),
      ),
    );
  }

  // ---------- Aberturas ----------

  const abertura = ({ nome, linhas }: Abertura) => {
    const { total, sabidas } = resumir(linhas, progresso);
    return el(
      'button',
      {
        type: 'button',
        className: 'item abertura',
        onclick: () => aoAbrir({ tipo: 'abertura', origem: { abertura: nome } }),
      },
      el('span', { className: `peao ${linhas[0]!.cor}` }),
      el(
        'span',
        { className: 'texto' },
        el('strong', {}, nome),
        el(
          'span',
          { className: 'progresso' },
          barraDeProgresso(sabidas, total),
          el('small', {}, `${sabidas} de ${total}`),
        ),
      ),
    );
  };

  /** As ligadas à vista; as outras guardadas por baixo, para o início continuar arrumado. */
  function asAberturas(): HTMLElement {
    const outras = aberturas.filter((a) => !ativas.includes(a));
    const guardadas = el(
      'details',
      { className: 'outras', open: vista.outras, ontoggle: () => (vista.outras = guardadas.open) },
      el('summary', {}, `Outras aberturas (${outras.length})`),
      el('div', { className: 'itens de-aberturas' }, ...outras.map(abertura)),
    );
    return el(
      'section',
      {},
      el(
        'div',
        { className: 'titulo-com-botao' },
        el('h2', { className: 'grupo' }, 'As minhas aberturas'),
        el('button', { type: 'button', onclick: () => aoAbrir({ tipo: 'aberturas' }) }, 'Escolher'),
      ),
      el('div', { className: 'itens de-aberturas' }, ...ativas.map(abertura)),
      outras.length > 0 && guardadas,
    );
  }

  // ---------- Página ----------

  const corpo = el('div', {});

  /** Enquanto pesquisas, os resultados tomam o lugar das aberturas. */
  function mostrarCorpo(): void {
    const aPesquisar = vista.pesquisa.trim() !== '';
    contagem.hidden = !aPesquisar;
    corpo.replaceChildren(aPesquisar ? resultados() : asAberturas());
  }
  mostrarCorpo();

  const offline = el('p', {});
  // Só fica pronto depois de tudo estar guardado no aparelho.
  void navigator.serviceWorker?.ready.then(() => (offline.textContent = 'Pronta a funcionar sem internet.'));

  return el(
    'main',
    { className: 'inicio largo' },
    el('header', {}, el('h1', {}, 'Treino de Aberturas'), definicoes),
    aviso && comEstado(el('p', { className: 'aviso bom' }, aviso)),
    progresso.aviso && el('p', { className: 'aviso' }, progresso.aviso),
    comecar(),
    caixa,
    contagem,
    corpo,
    el(
      'footer',
      {},
      el('a', { href: CODIGO_FONTE, target: '_blank', rel: 'noopener noreferrer' }, 'Código-fonte'),
      ' (licença GPL-3.0). Nomes e ECO: ',
      el(
        'a',
        { href: 'https://github.com/lichess-org/chess-openings', target: '_blank', rel: 'noopener noreferrer' },
        'Lichess',
      ),
      '.',
      offline,
    ),
  );
}

function comEstado(elemento: HTMLElement): HTMLElement {
  elemento.setAttribute('role', 'status');
  return elemento;
}
