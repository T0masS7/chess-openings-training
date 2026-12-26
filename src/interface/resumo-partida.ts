import { FASES, NOMES_DAS_FASES, type Fase } from '../partidas/fases.ts';
import type { JogadaDoResumo, Quem, Resumo } from '../partidas/resumo.ts';
import { jogadaComNumero } from '../regras/notacao.ts';
import { CLASSES, NOMES_DAS_CLASSES, type Classe } from '../vantagem/classe.ts';
import { el } from './dom.ts';
import { icone, type NomeDoIcone } from './icones.ts';
import type { NivelNoResumo } from './nivel-jogado.ts';
import { sinal } from './sinais.ts';

export interface PedidoDoResumo {
  resumo: Resumo;
  grafico: HTMLElement;
  /** O que dizer por cima de tudo, por exemplo ao acabares de rever. */
  recado?: string | undefined;
  /** Porque é que a jogada que mais custou era má, numa frase. Vazio se não houver um motivo claro. */
  porque: string;
  /** A precisão que é normal no teu nível. */
  normal: { nivel: number; precisao: number } | null;
  /** O que se diz do teu nível. Null se a app não o mostrar. */
  nivel: NivelNoResumo | null;
  /** Tiveste ajuda: a partida não entra nas tuas médias. */
  comAjuda: boolean;
  /** Se os teus erros foram à pressa. Null se a partida não tiver relógio. */
  tempo?: { frase: string; conselho: string } | null;
  /** O que há a dizer da abertura. */
  abertura?: HTMLElement | undefined;
  /** O que se pode fazer a seguir, além dos botões grandes. */
  acoes?: readonly HTMLElement[] | undefined;
  /** Mostra estas jogadas no tabuleiro, uma a uma. */
  aoIr(jogadas: readonly number[]): void;
  /** Uma partida analisada antes da 7.0: leva estas oportunidades para "Os meus erros". */
  porGuardar?: { quantas: number; guardar(): void } | undefined;
}

const NAO_SE_COMPARA = 'A precisão não se compara com a do Chess.com: a fórmula é outra.';
const ICONE_DA_FASE: Readonly<Record<Fase, NomeDoIcone>> = { abertura: 'abertura', 'meio-jogo': 'meio-jogo', final: 'rei' };

const emNumero = (valor: number | null | undefined): string => (valor === null || valor === undefined ? '–' : String(Math.round(valor)));

/** Tudo o que se diz de uma partida, num só ecrã: primeiro os números, e só depois o tabuleiro. */
export function conteudoDoResumo(pedido: PedidoDoResumo): HTMLElement[] {
  const { resumo, grafico, recado, porque, tempo, abertura, acoes = [], aoIr, porGuardar } = pedido;
  return [
    recado && el('p', { className: 'recado' }, recado),
    grafico,
    osNumeros(pedido),
    aTabela(resumo, aoIr),
    resumo.fases.length > 0 && asFases(resumo),
    oQueCustou(resumo.aPior, porque, aoIr),
    porGuardar && aGuardar(porGuardar),
    abertura,
    acoes.length > 0 && el('div', { className: 'acoes' }, ...acoes),
    tempo && el('div', { className: 'pista' }, el('p', {}, el('strong', {}, 'Tempo para pensar')), el('p', {}, tempo.frase), el('p', { className: 'nota' }, tempo.conselho)),
    asNotas(pedido),
  ].filter((e): e is HTMLElement => e instanceof HTMLElement);
}

// ---------- A precisão e o nível ----------

function osNumeros({ resumo: { porDecidir }, normal, nivel, comAjuda }: PedidoDoResumo): HTMLElement {
  const deQuem = (nome: string, valor: number | null) => el('span', {}, el('strong', {}, emNumero(valor)), el('small', {}, nome));
  return el(
    'div',
    { className: 'numeros-do-resumo' },
    el(
      'section',
      {},
      el('h3', {}, 'Precisão'),
      el('p', { className: 'dos-dois' }, deQuem('Tu', porDecidir.tu), deQuem('Ele', porDecidir.ele)),
      el(
        'div',
        {},
        normal && el('p', { className: 'nota' }, `Normal aos ${normal.nivel}: ${Math.round(normal.precisao)}`),
        // Com o Elo à vista, é ele que o diz.
        comAjuda && !nivel && el('p', { className: 'nota' }, 'Com ajuda: não conta.'),
      ),
    ),
    nivel && el('section', {}, el('h3', {}, 'Elo'), el('p', { className: 'intervalo' }, el('strong', {}, nivel.valor)), el('p', { className: 'nota' }, nivel.nota)),
  );
}

function asNotas({ resumo: { precisao }, nivel }: PedidoDoResumo): HTMLElement {
  return el(
    'div',
    { className: 'notas' },
    ...[
      `A precisão em destaque só conta as jogadas com a partida por decidir. Na partida toda: tu ${emNumero(precisao.tu)}, ele ${emNumero(precisao.ele)}.`,
      NAO_SE_COMPARA,
      ...(nivel ? [nivel.aviso] : []),
    ].map((frase) => el('p', { className: 'nota' }, frase)),
  );
}

// ---------- As jogadas de cada tipo ----------

/** Tu, o tipo de jogada e ele. Tocar num número leva a essas jogadas. */
function aTabela({ contas }: Resumo, aoIr: PedidoDoResumo['aoIr']): HTMLElement {
  const quantas = (quem: Quem, classe: Classe) => contas[quem][classe].length;
  const comJogadas = CLASSES.filter((classe) => quantas('tu', classe) + quantas('ele', classe) > 0);
  const maximo = Math.max(1, ...comJogadas.flatMap((classe) => [quantas('tu', classe), quantas('ele', classe)]));

  function conta(quem: Quem, classe: Classe): HTMLElement {
    const jogadas = contas[quem][classe];
    const celula = el('td', { className: quem });
    // Uma barra a sair do meio: vê-se logo quem fez mais de cada uma.
    celula.style.setProperty('--parte', `${(100 * jogadas.length) / maximo}%`);
    if (jogadas.length === 0) return celula.append('0'), celula.classList.add('nenhuma'), celula;
    const botao = el('button', { type: 'button', onclick: () => aoIr(jogadas) }, String(jogadas.length));
    const [uma, varias] = NOMES_DAS_CLASSES[classe];
    botao.setAttribute('aria-label', `${jogadas.length} ${(jogadas.length === 1 ? uma : varias).toLowerCase()}, ${quem === 'tu' ? 'tuas' : 'dele'}: ver no tabuleiro`);
    celula.append(botao);
    return celula;
  }

  const cabeca = (texto: string) => Object.assign(el('th', {}, texto), { scope: 'col' });
  return el(
    'table',
    { className: 'tabela-das-jogadas' },
    el('thead', {}, el('tr', {}, cabeca('Tu'), cabeca('Jogada'), cabeca('Ele'))),
    el(
      'tbody',
      {},
      ...comJogadas.map((classe) => {
        const linha = el('tr', {}, conta('tu', classe), Object.assign(el('th', {}, sinal(classe), NOMES_DAS_CLASSES[classe][0]), { scope: 'row' }), conta('ele', classe));
        linha.dataset['classe'] = classe;
        return linha;
      }),
    ),
  );
}

// ---------- As fases e o que mais custou ----------

function asFases({ fases }: Resumo): HTMLElement {
  /** Antes da primeira que jogaste, só pode estar a linha de onde a partida continuou. */
  const primeira = FASES.indexOf(fases[0]!.fase);
  return el(
    'ul',
    { className: 'fases-da-partida' },
    ...FASES.map((fase, i) => {
      const dela = fases.find((f) => f.fase === fase);
      const minha = dela?.precisao.tu ?? null;
      const semNumero = !dela || dela.jogadas === 0 ? (i < primeira ? 'já vinha feita' : 'não houve') : 'já decidida';
      return el(
        'li',
        { className: minha === null ? 'sem-numero' : '' },
        icone(ICONE_DA_FASE[fase]),
        el('span', {}, NOMES_DAS_FASES[fase]),
        minha === null ? el('small', {}, semNumero) : el('strong', {}, emNumero(minha)),
      );
    }),
  );
}

function oQueCustou(aPior: JogadaDoResumo | null, porque: string, aoIr: PedidoDoResumo['aoIr']): HTMLElement {
  if (!aPior) return el('p', { className: 'custou nenhuma' }, 'Nenhuma jogada tua te custou a partida.');
  const { n, lance } = aPior;
  return el(
    'p',
    { className: 'custou' },
    'O que mais custou: ',
    el('button', { type: 'button', className: 'jogada', onclick: () => aoIr([n]) }, jogadaComNumero(n, lance.san)),
    porque ? ` ${porque}` : '',
  );
}

function aGuardar({ quantas, guardar }: { quantas: number; guardar(): void }): HTMLElement {
  const caixa = el('p', { className: 'pista por-guardar' });
  const botao = el('button', { type: 'button' }, 'Guardar em "Os meus erros"');
  botao.onclick = () => {
    guardar();
    caixa.replaceChildren('Guardado. Vais voltar a ver isto em "Os meus erros".');
  };
  caixa.append(quantas === 1 ? 'Há 1 oportunidade perdida que ainda não guardaste. ' : `Há ${quantas} oportunidades perdidas que ainda não guardaste. `, botao);
  return caixa;
}
