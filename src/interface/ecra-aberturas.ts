import type { Nivel } from '../niveis/niveis.ts';
import { porNivel, type AberturaNoNivel } from '../niveis/vista.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { resumir } from '../progresso/resumo.ts';
import { pesquisar } from '../repertorio/pesquisa.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { origemDaLinha } from '../treino/escolha.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { avisoBom, jogadasDaLinha, plural } from './cartoes.ts';
import { el } from './dom.ts';
import { miniTabuleiro } from './mini-tabuleiro.ts';
import type { Ecra, Pagina } from './navegacao.ts';
import { barraDeProgresso, contaDasLinhas } from './passos.ts';

const MAX_RESULTADOS = 30;

/** O que estava aberto nesta página, para ficar igual quando voltas. */
export interface VistaDasAberturas {
  /** A lista das aberturas desligadas está aberta. */
  outras: boolean;
  pesquisa: string;
}

export interface PedidoDasAberturas {
  aberturas: readonly AberturaNoNivel[];
  /** As que entram no treino de hoje e em "tudo misturado". */
  ativas: readonly AberturaNoNivel[];
  /** As linhas de todos os níveis, por inteiro, para a pesquisa. */
  todas: readonly Linha[];
  /** O teu. */
  nivel: Nivel;
  progresso: Progresso;
  /** Vai sendo atualizada à medida que mexes. */
  vista: VistaDasAberturas;
  aviso?: string | undefined;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

/** As tuas aberturas, com a pesquisa de linhas. */
export function ecraAberturas({
  aberturas,
  ativas,
  todas,
  nivel: teu,
  progresso,
  vista,
  aviso,
  aoAbrir,
  aoVoltar,
}: PedidoDasAberturas): Ecra {
  // ---------- Pesquisa ----------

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
    const { abertura, variante, nome, cor, final, nivel = teu } = linha;
    const abrir = () => aoAbrir({ tipo: 'linha', origem: origemDaLinha(linha) });
    return el(
      'button',
      { type: 'button', className: 'item', onclick: abrir },
      miniTabuleiro(final, cor),
      el(
        'span',
        { className: 'texto' },
        el('strong', {}, nome),
        el('small', {}, `${abertura}: ${variante}${nivel > teu ? ` · nível ${nivel}` : ''}`),
        el('small', {}, jogadasDaLinha(linha)),
      ),
    );
  }

  // ---------- Aberturas ----------

  const abertura = ({ nome, linhas, nivel }: AberturaNoNivel) => {
    const conta = resumir(linhas, progresso);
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
        nivel > teu && el('small', {}, `Começa no nível ${nivel}`),
        el(
          'span',
          { className: 'progresso' },
          barraDeProgresso(conta),
          el('small', {}, contaDasLinhas(conta)),
        ),
      ),
    );
  };

  /** As ligadas à vista; as outras guardadas por baixo, para a página continuar arrumada. */
  function asAberturas(): HTMLElement {
    const outras = porNivel(aberturas).filter((a) => !ativas.includes(a));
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
        el('h2', { className: 'grupo' }, 'As minhas aberturas', el('small', {}, `Nível ${teu}`)),
        el('button', { type: 'button', onclick: () => aoAbrir({ tipo: 'escolher' }) }, 'Escolher'),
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

  return {
    elemento: el(
      'main',
      { className: 'inicio largo' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, 'Aberturas')),
      aviso && avisoBom(aviso),
      caixa,
      contagem,
      corpo,
    ),
  };
}
