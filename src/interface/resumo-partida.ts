import { FASES, NOMES_DAS_FASES } from '../partidas/fases.ts';
import type { JogadaDoResumo, Quem, Resumo } from '../partidas/resumo.ts';
import { jogadaComNumero } from '../regras/notacao.ts';
import { A_MELHORAR, CLASSES, NOMES_DAS_CLASSES, type Classe } from '../vantagem/classe.ts';
import { el } from './dom.ts';
import { sinal } from './sinais.ts';

export interface PedidoDoResumo {
  resumo: Resumo;
  /** Porque é que a jogada que mais custou era má, numa frase. Vazio se não houver um motivo claro. */
  porque: string;
  /** O que se diz do rating. Vazio se a partida não der para isso. */
  rating: readonly HTMLElement[];
  /** Se os teus erros foram à pressa. Null se a partida não tiver relógio. */
  tempo?: { frase: string; conselho: string } | null;
  /** Mostra uma jogada no tabuleiro. */
  aoIr(n: number): void;
  /** Uma partida analisada antes da 7.0: leva estas oportunidades para "Os meus erros". */
  porGuardar?: { quantas: number; guardar(): void } | undefined;
}

export interface PainelDoResumo {
  elemento: HTMLElement;
  /** Diz em que jogada estás, para se ver que grupo estás a percorrer. */
  marcar(n: number): void;
}

const NAO_SE_COMPARA = 'Não se compara com a do Chess.com: a fórmula é outra.';
const DE_QUEM: Readonly<Record<Quem, string>> = { tu: 'Tu', ele: 'Ele' };

/** Em palavras, para quem não sabe se 60 é bom ou mau. */
const comoFoi = (precisao: number): string =>
  precisao >= 80 ? 'muito bem' : precisao >= 65 ? 'bem' : precisao >= 50 ? 'mais ou menos' : 'difícil';

/** O resumo no fim de uma partida: o que custou mais, a precisão, as jogadas de cada tipo e as fases. */
export function painelDoResumo({ resumo, porque, rating, tempo, aoIr, porGuardar }: PedidoDoResumo): PainelDoResumo {
  const { aPior, precisao, fases, contas } = resumo;
  const grupos: { botao: HTMLButtonElement; onde: HTMLElement; jogadas: readonly number[] }[] = [];
  let aVer = -1;

  /** Um botão com o sinal, o nome e quantas são. Cada toque leva à seguinte. */
  function grupo(quem: Quem, classe: Classe): HTMLElement {
    const jogadas = contas[quem][classe];
    const [uma, varias] = NOMES_DAS_CLASSES[classe];
    const onde = el('small', {});
    const botao = el(
      'button',
      {
        type: 'button',
        className: 'grupo-de-jogadas',
        onclick: () => aoIr(jogadas.find((n) => n > aVer) ?? jogadas[0]!),
      },
      sinal(classe),
      el('span', {}, jogadas.length === 1 ? uma : varias),
      el('strong', {}, String(jogadas.length)),
      onde,
    );
    grupos.push({ botao, onde, jogadas });
    return botao;
  }

  function deQuem(quem: Quem): HTMLElement {
    const comJogadas = CLASSES.filter((classe) => contas[quem][classe].length > 0);
    const fila = (titulo: string, serve: (classe: Classe) => boolean) => {
      const classes = comJogadas.filter(serve);
      return classes.length > 0 && el('div', { className: 'fila' }, el('small', {}, titulo), ...classes.map((c) => grupo(quem, c)));
    };
    return el(
      'div',
      { className: 'de-quem' },
      fila('Boas', (c) => c !== 'neutra' && !A_MELHORAR.includes(c)),
      fila('Perderam muito, mas já estava decidido', (c) => c === 'neutra'),
      fila(quem === 'tu' ? 'A melhorar' : 'Onde ele falhou', (c) => A_MELHORAR.includes(c)),
    );
  }

  const lados = { tu: deQuem('tu'), ele: deQuem('ele') };
  const escolhas = (['tu', 'ele'] as const).map((quem) =>
    el('button', { type: 'button', onclick: () => escolher(quem) }, quem === 'tu' ? 'As tuas jogadas' : 'As dele'),
  );
  function escolher(quem: Quem): void {
    lados.tu.hidden = quem !== 'tu';
    lados.ele.hidden = quem !== 'ele';
    escolhas.forEach((b, i) => b.setAttribute('aria-pressed', String((i === 0) === (quem === 'tu'))));
  }
  escolher('tu');

  const elemento = el(
    'section',
    { className: 'pista resumo-da-partida' },
    el('h2', {}, 'Resumo da partida'),
    oQueCustou(aPior, porque, aoIr),
    porGuardar && aGuardar(porGuardar),
    ...rating,
    el('h3', {}, 'Precisão'),
    ...(['tu', 'ele'] as const).map((quem) => medidor(DE_QUEM[quem], precisao[quem], quem)),
    el('p', { className: 'nota' }, NAO_SE_COMPARA),
    el('h3', {}, 'Jogada a jogada'),
    el('div', { className: 'alternar' }, ...escolhas),
    lados.tu,
    lados.ele,
    el('p', { className: 'nota' }, 'Toca num grupo para veres essas jogadas, uma a uma.'),
    ...(fases.length > 0 ? [el('h3', {}, 'Como estiveste'), asFases(resumo)] : []),
    ...(tempo ? [el('h3', {}, 'Tempo para pensar'), el('p', {}, tempo.frase), el('p', { className: 'nota' }, tempo.conselho)] : []),
  );

  return {
    elemento,
    marcar(n) {
      aVer = n;
      for (const { botao, onde, jogadas } of grupos) {
        const i = jogadas.indexOf(n);
        botao.classList.toggle('atual', i >= 0);
        onde.textContent = i >= 0 && jogadas.length > 1 ? `${i + 1} de ${jogadas.length}` : '';
      }
    },
  };
}

function oQueCustou(aPior: JogadaDoResumo | null, porque: string, aoIr: (n: number) => void): HTMLElement {
  if (!aPior) return el('p', {}, 'Nenhuma jogada tua te custou a partida.');
  const { n, lance } = aPior;
  return el(
    'p',
    { className: 'custou' },
    'O que mais te custou: ',
    el('button', { type: 'button', className: 'jogada', onclick: () => aoIr(n) }, jogadaComNumero(n, lance.san)),
    porque ? ` ${porque}` : '',
  );
}

function aGuardar({ quantas, guardar }: { quantas: number; guardar(): void }): HTMLElement {
  const caixa = el('p', { className: 'por-guardar' });
  const botao = el('button', { type: 'button' }, 'Guardar em "Os meus erros"');
  botao.onclick = () => {
    guardar();
    caixa.replaceChildren('Guardado. Vais voltar a ver isto em "Os meus erros".');
  };
  caixa.append(quantas === 1 ? 'Há 1 oportunidade perdida que ainda não guardaste. ' : `Há ${quantas} oportunidades perdidas que ainda não guardaste. `, botao);
  return caixa;
}

/** Uma barra com um número de 0 a 100. */
function medidor(nome: string, valor: number | null, classe: Quem): HTMLElement {
  const certo = valor === null ? 0 : Math.round(valor);
  const barra = el('span', { className: 'cheio' });
  barra.style.width = `${certo}%`;
  return el(
    'p',
    { className: `medidor ${classe}` },
    el('span', {}, nome),
    el('span', { className: 'calha', ariaHidden: 'true' }, barra),
    el('strong', {}, valor === null ? '–' : String(certo)),
  );
}

function asFases({ fases }: Resumo): HTMLElement {
  const total = fases.reduce((soma, f) => soma + f.jogadas, 0);
  /** Antes da primeira que jogaste, só pode estar a linha de onde a partida continuou. */
  const primeira = FASES.indexOf(fases[0]!.fase);
  return el(
    'ul',
    { className: 'fases-da-partida' },
    ...FASES.map((fase, i) => {
      const dela = fases.find((f) => f.fase === fase);
      const minha = dela?.precisao.tu;
      if (!dela || minha === undefined || minha === null) {
        return el('li', { className: 'por-jogar' }, el('strong', {}, NOMES_DAS_FASES[fase]), el('small', {}, i < primeira ? 'já vinha feita da linha' : 'não chegaste cá'));
      }
      const item = el(
        'li',
        {},
        el('strong', {}, NOMES_DAS_FASES[fase]),
        el('span', { className: 'valor' }, String(Math.round(minha))),
        el('small', {}, `${comoFoi(minha)}, em ${dela.jogadas === 1 ? '1 jogada' : `${dela.jogadas} jogadas`}`),
      );
      item.style.flexGrow = String(Math.max(0.2, dela.jogadas / Math.max(1, total)));
      return item;
    }),
  );
}
