import { NIVEIS } from '../niveis/niveis.ts';
import { castigaOsTeusErros, comecoNaVariante, ladoDoBot, nomeSemSurpresas, outroLado, retratoSemFim } from '../praticar/contra-abertura.ts';
import { dizerRegisto, registoContra } from '../praticar/contra-registo.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { escreverJogadas } from '../regras/notacao.ts';
import type { Cor } from '../regras/jogo.ts';
import type { Abertura, Variante } from '../repertorio/catalogo.ts';
import { nomeTem, pesquisar } from '../repertorio/pesquisa.ts';
import { codigosEco } from '../repertorio/retrato.ts';
import { posicoes, type Linha } from '../repertorio/tipos.ts';
import { ARMADILHAS } from '../niveis/corte.ts';
import { origemDaLinha } from '../treino/escolha.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { juntar, plural } from './cartoes.ts';
import { el } from './dom.ts';
import { icone, type NomeDoIcone } from './icones.ts';
import { miniTabuleiro } from './mini-tabuleiro.ts';
import type { Ecra, Pagina } from './navegacao.ts';

const MAX_LINHAS = 30;
const MAX_MAIS_COMUNS = 3;

/** "Nível 700" ou "Níveis 400 a 1500". As que importaste não têm. */
export function dizerNiveis(linhas: readonly Linha[]): string {
  const niveis = NIVEIS.filter((n) => linhas.some((l) => l.nivel === n));
  const [primeiro, ultimo] = [niveis[0], niveis.at(-1)];
  if (primeiro === undefined) return 'Importada por ti';
  return primeiro === ultimo ? `Nível ${primeiro}` : `Níveis ${primeiro} a ${ultimo}`;
}

/** O que esperar de uma variante em que és tu quem erra ou quem pode cair. Vazio nas outras. */
export function oQueTeEspera(variante: string): string {
  if (variante === ARMADILHAS) return 'O bot tenta apanhar-te. Só no fim te digo se caíste.';
  return castigaOsTeusErros(variante) ? 'Aqui, as jogadas fracas são as tuas: vês como o bot as aproveita.' : '';
}

export interface PedidoDeContra {
  /** Todas, de todos os níveis, e também as que importaste. */
  aberturas: readonly Abertura[];
  /** As que os teus adversários mais jogaram, da mais comum para a mais rara. */
  maisComuns: readonly { abertura: Abertura; vezes: number }[];
  progresso: Progresso;
  /** O que escreveste na pesquisa, para ficar igual quando voltas. */
  vista: { pesquisa: string };
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

const opcao = (desenho: NomeDoIcone, titulo: string, notas: string[], onclick: () => void) =>
  el(
    'button',
    { type: 'button', className: 'item opcao', onclick },
    icone(desenho),
    el('span', { className: 'texto' }, el('strong', {}, titulo), ...notas.filter(Boolean).map((nota) => el('small', { className: 'inteiro' }, nota))),
  );

/** Escolher contra que abertura jogas. */
export function ecraContra({ aberturas, maisComuns, progresso, vista, aoAbrir, aoVoltar }: PedidoDeContra): Ecra {
  const cartao = (abertura: Abertura, vezes = 0) =>
    el(
      'button',
      { type: 'button', className: 'item abertura', onclick: () => aoAbrir({ tipo: 'contra', origem: { abertura: abertura.nome } }) },
      el('span', { className: `peao ${ladoDoBot(abertura)}` }),
      el(
        'span',
        { className: 'texto' },
        el('strong', {}, abertura.nome),
        el('small', { className: 'inteiro' }, dizerNiveis(abertura.linhas)),
        vezes > 0 && el('small', { className: 'inteiro' }, `Apareceu-te em ${vezes === 1 ? '1 partida' : `${vezes} partidas`}.`),
        el('small', { className: 'inteiro' }, dizerRegisto(registoContra(progresso, abertura.nome))),
      ),
    );
  const grupo = (titulo: string, nota: string, cartoes: HTMLElement[], classe = 'itens') =>
    cartoes.length === 0 ? [] : [el('h2', { className: 'grupo' }, titulo, nota && el('small', {}, nota)), el('div', { className: classe }, ...cartoes)];

  // ---------- Pesquisa ----------

  const caixa = el('input', {
    type: 'search',
    className: 'pesquisa',
    placeholder: 'Procurar pelo nome (ex.: London)',
    value: vista.pesquisa,
    autocomplete: 'off',
    spellcheck: false,
    oninput: () => {
      vista.pesquisa = caixa.value;
      mostrarCorpo();
    },
  });
  caixa.setAttribute('aria-label', 'Procurar uma abertura, uma variante ou uma linha pelo nome');
  caixa.setAttribute('enterkeyhint', 'search');
  const contagem = el('p', { className: 'lado' });
  contagem.setAttribute('role', 'status');

  /** Cada nome aparece uma vez: se a abertura já está à vista, as linhas dela encontram-se lá dentro. */
  function resultados(texto: string): HTMLElement[] {
    const achadas = aberturas.filter((a) => nomeTem(a.nome, texto));
    const variantes = aberturas
      .filter((a) => !achadas.includes(a))
      .flatMap((abertura) => abertura.variantes.filter((v) => nomeTem(`${abertura.nome} ${v.nome}`, texto)).map((variante) => ({ abertura, variante })));
    const jaVistas = new Set([...achadas, ...variantes.map((v) => v.variante)].flatMap((x) => x.linhas));
    const linhas = pesquisar(aberturas.flatMap((a) => a.linhas), texto).filter((l) => !jaVistas.has(l));
    const nada = achadas.length + variantes.length + linhas.length === 0;
    contagem.textContent = nada
      ? 'Não encontrei nada com esse nome. Experimenta o nome em inglês (Slav) ou uma jogada (2.Cf3).'
      : linhas.length > MAX_LINHAS
        ? `Mostro as primeiras ${MAX_LINHAS} linhas, de ${linhas.length}.`
        : '';
    contagem.hidden = contagem.textContent === '';
    return [
      ...grupo('Aberturas', '', achadas.map((a) => cartao(a)), 'itens de-aberturas'),
      ...grupo('Variantes', '', variantes.map(({ abertura, variante }) => cartaoDaVariante(abertura, variante, aoAbrir, true))),
      ...grupo('Linhas', '', linhas.slice(0, MAX_LINHAS).map((l) => cartaoDaLinha(l, aberturas.find((a) => a.nome === l.abertura)!, aoAbrir))),
    ];
  }

  // ---------- Página ----------

  const deLado = (cor: Cor) =>
    grupo(`O bot joga de ${cor}`, `Tu jogas de ${outroLado(cor)}.`, aberturas.filter((a) => ladoDoBot(a) === cor).map((a) => cartao(a)), 'itens de-aberturas');
  const tudo = () => [
    el(
      'div',
      { className: 'itens' },
      opcao('misturar', 'Surpreende-me', ['O bot escolhe a abertura. Só te digo a cor.'], () => aoAbrir({ tipo: 'contra-jogar', id: 'surpresa' })),
    ),
    ...grupo(
      'As que mais te aparecem',
      'Nas tuas partidas do Chess.com.',
      maisComuns.slice(0, MAX_MAIS_COMUNS).map(({ abertura, vezes }) => cartao(abertura, vezes)),
      'itens de-aberturas',
    ),
    ...deLado('brancas'),
    ...deLado('pretas'),
  ];
  const corpo = el('div', {});
  function mostrarCorpo(): void {
    const texto = vista.pesquisa.trim();
    contagem.hidden = true;
    corpo.replaceChildren(...(texto === '' ? tudo() : resultados(texto)));
  }
  mostrarCorpo();

  return {
    elemento: el(
      'main',
      { className: 'inicio largo' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, 'Treinar contra uma abertura')),
      el('p', { className: 'lado' }, 'O bot joga a abertura, e tu jogas do outro lado.'),
      caixa,
      contagem,
      corpo,
    ),
  };
}

/** Escolher a variante: qualquer uma, ou uma em especial. */
export function ecraContraVariantes({ abertura, progresso, aoAbrir, aoVoltar }: Pick<PedidoDeContra, 'progresso' | 'aoAbrir' | 'aoVoltar'> & { abertura: Abertura }): Ecra {
  const cor = ladoDoBot(abertura);
  const registo = dizerRegisto(registoContra(progresso, abertura.nome));
  return {
    elemento: el(
      'main',
      { className: 'inicio largo' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, abertura.nome)),
      el('p', { className: 'lado' }, `O bot joga de ${cor} e tu de ${outroLado(cor)}. ${registo}`.trim()),
      el(
        'div',
        { className: 'itens' },
        opcao('misturar', 'Qualquer variante', ['Sai uma à sorte, até ao nível que escolheres para o bot.'], () =>
          aoAbrir({ tipo: 'contra-jogar', origem: { abertura: abertura.nome } }),
        ),
      ),
      el('h2', { className: 'grupo' }, 'Ou escolhe uma variante'),
      el('div', { className: 'itens' }, ...abertura.variantes.map((v) => cartaoDaVariante(abertura, v, aoAbrir))),
    ),
  };
}

function cartaoDaVariante(abertura: Abertura, variante: Variante, aoAbrir: (pagina: Pagina) => void, comAbertura = false): HTMLElement {
  const { nome, linhas } = variante;
  const abrir = () => aoAbrir({ tipo: 'contra-jogar', origem: { abertura: abertura.nome, variante: nome } });
  const titulo = comAbertura ? `${abertura.nome}: ${nome}` : nome;
  const quantas = juntar(dizerNiveis(linhas), plural(linhas.length));
  const espera = oQueTeEspera(nome);
  // O desenho de uma armadilha, ou do que ela castiga, mostrava o fim.
  if (espera) return opcao(nome === ARMADILHAS ? 'perigo' : 'castigar', titulo, [quantas, espera], abrir);
  const { posicao, sans, exemplo } = retratoSemFim(abertura, variante);
  return el(
    'button',
    { type: 'button', className: 'item', onclick: abrir },
    miniTabuleiro(posicao, outroLado(linhas[0]!.cor)),
    el(
      'span',
      { className: 'texto' },
      el('strong', {}, titulo),
      el('small', { className: 'inteiro' }, quantas),
      el('small', {}, juntar(codigosEco(linhas), `${exemplo ? 'ex.: ' : ''}${escreverJogadas(sans)}`)),
    ),
  );
}

function cartaoDaLinha(linha: Linha, abertura: Abertura, aoAbrir: (pagina: Pagina) => void): HTMLElement {
  const n = comecoNaVariante(linha, abertura);
  const daVariante = abertura.linhas.filter((l) => l.variante === linha.variante);
  return el(
    'button',
    { type: 'button', className: 'item', onclick: () => aoAbrir({ tipo: 'contra-jogar', origem: origemDaLinha(linha) }) },
    miniTabuleiro(n > 0 ? posicoes(linha)[n - 1]! : linha.jogadas[0]!.chave, outroLado(linha.cor)),
    el(
      'span',
      { className: 'texto' },
      el('strong', {}, nomeSemSurpresas(linha, daVariante)),
      el('small', {}, `${linha.abertura}: ${linha.variante}`),
      el('small', {}, dizerNiveis([linha])),
    ),
  );
}
