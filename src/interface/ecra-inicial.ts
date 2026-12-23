import type { Progresso } from '../progresso/progresso.ts';
import { resumir } from '../progresso/resumo.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import { pesquisar } from '../repertorio/pesquisa.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { escolher, escolherRevisao, origemDaLinha, type Origem } from '../treino/escolha.ts';
import { agruparVariantes } from '../treino/grupos.ts';
import { barraDeProgresso, jogadasDaLinha, plural, resumoDaVariante } from './cartoes.ts';
import { el } from './dom.ts';
import { icone, type NomeDoIcone } from './icones.ts';
import { miniTabuleiro } from './mini-tabuleiro.ts';
import type { Pagina } from './navegacao.ts';
import { perguntar } from './pergunta.ts';

const CODIGO_FONTE = 'https://github.com/T0masS7/chess-openings-training';
const MAX_RESULTADOS = 30;

/** O que estava aberto no início, para ficar igual quando voltas. */
export interface VistaDoInicio {
  abertura?: string;
  pesquisa: string;
}

export interface PedidoDoInicio {
  aberturas: readonly Abertura[];
  progresso: Progresso;
  /** O último treino, para continuar. */
  ultimo: Origem | null;
  /** O que diz o botão do treino de hoje. */
  hoje: { titulo: string; nota: string };
  /** Vai sendo atualizada à medida que mexes. */
  vista: VistaDoInicio;
  aviso?: string | undefined;
  aoAbrir(pagina: Pagina): void;
  /** Alguma coisa mudou: mostrar o início outra vez, com este aviso. */
  aoMudar(aviso: string): void;
}

export function ecraInicial({
  aberturas,
  progresso,
  ultimo,
  hoje,
  vista,
  aviso,
  aoAbrir,
  aoMudar,
}: PedidoDoInicio): HTMLElement {
  const definicoes = el(
    'button',
    { type: 'button', className: 'redondo', title: 'Definições', onclick: () => aoAbrir({ tipo: 'definicoes' }) },
    icone('definicoes'),
  );
  definicoes.setAttribute('aria-label', 'Definições');

  /** Botão que começa um treino. */
  const treinar = (texto: string, origem: Origem, className = '', rever = false) =>
    el(
      'button',
      { type: 'button', className, onclick: () => aoAbrir({ tipo: 'treino', origem, rever }) },
      texto,
    );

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

  function comecar(): HTMLElement {
    // Se a abertura tiver sido apagada entretanto, treina-se tudo.
    const anterior = ultimo && escolher(ultimo, aberturas, progresso);
    const { titulo, origem } = anterior ?? escolher({}, aberturas, progresso)!;
    return el(
      'div',
      { className: 'comecar' },
      grande('hoje', hoje.titulo, hoje.nota, { tipo: 'hoje' }, 'principal'),
      grande('jogar', anterior ? 'Continuar treino' : 'Treinar à vontade', titulo, { tipo: 'treino', origem }),
      osMeusErros(),
      // Só aparece quando faz alguma coisa diferente do botão grande.
      origem.abertura !== undefined && treinar('ou treinar tudo misturado', {}, 'ligacao'),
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

  vista.abertura = (aberturas.find((a) => a.nome === (vista.abertura ?? ultimo?.abertura)) ?? aberturas[0]!).nome;
  const separadores = aberturas.map(({ nome, linhas }) =>
    el(
      'button',
      {
        type: 'button',
        onclick: () => {
          vista.abertura = nome;
          mostrarCorpo();
        },
      },
      el('span', { className: `peao ${linhas[0]!.cor}` }),
      nome,
    ),
  );
  const escolhaDeAbertura = el('div', { className: 'separadores' }, ...separadores);
  escolhaDeAbertura.setAttribute('role', 'group');
  escolhaDeAbertura.setAttribute('aria-label', 'Abertura');

  function paginaDaAbertura(abertura: Abertura): HTMLElement {
    const { nome, linhas, variantes, importada } = abertura;
    const { total, sabidas } = resumir(linhas, progresso);
    const revisao = escolherRevisao(abertura, progresso);
    const grupos = agruparVariantes(variantes);

    return el(
      'section',
      {},
      el(
        'div',
        { className: 'cartao baixo' },
        el('p', { className: 'lado' }, `Jogas com as ${linhas[0]!.cor}. Sabes ${sabidas} de ${total}.`),
        barraDeProgresso(sabidas, total),
        el(
          'div',
          { className: 'botoes' },
          treinar('Treinar tudo', { abertura: nome }),
          revisao && treinar(`Rever ${revisao.linhas().length}`, { abertura: nome }, '', true),
        ),
      ),
      ...grupos.flatMap(({ titulo, nota, variantes: doGrupo }) => [
        // Uma abertura importada não tem grupos: é só uma lista.
        grupos.length > 1 && el('h2', { className: 'grupo' }, titulo, nota && el('small', {}, nota)),
        el(
          'div',
          { className: 'itens' },
          ...doGrupo.map((v) =>
            el(
              'button',
              {
                type: 'button',
                className: 'item',
                onclick: () => aoAbrir({ tipo: 'variante', origem: { abertura: nome, variante: v.nome } }),
              },
              ...resumoDaVariante(v, progresso, v.nome),
            ),
          ),
        ),
      ]),
      importada !== undefined &&
        el(
          'button',
          { type: 'button', className: 'discreto', onclick: () => void apagar(importada) },
          'Apagar esta abertura',
        ),
    );
  }

  async function apagar(nome: string): Promise<void> {
    const sim = await perguntar(`Apagar "${nome}" deste aparelho?`, 'Apagar');
    if (!sim) return;
    progresso.apagarImportada(nome);
    aoMudar(`Apaguei "${nome}".`);
  }

  // ---------- Página ----------

  const corpo = el('div', {});

  /** Enquanto pesquisas, os resultados tomam o lugar das aberturas. */
  function mostrarCorpo(): void {
    const aPesquisar = vista.pesquisa.trim() !== '';
    escolhaDeAbertura.hidden = aPesquisar;
    contagem.hidden = !aPesquisar;
    separadores.forEach((s, i) => s.setAttribute('aria-pressed', String(aberturas[i]!.nome === vista.abertura)));
    corpo.replaceChildren(
      aPesquisar ? resultados() : paginaDaAbertura(aberturas.find((a) => a.nome === vista.abertura)!),
    );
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
    escolhaDeAbertura,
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
