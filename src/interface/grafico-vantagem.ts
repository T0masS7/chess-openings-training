import { jogadaComNumero } from '../regras/notacao.ts';
import { eBoa, type Efeito, type JogadaAvaliada } from '../vantagem/efeito.ts';
import { probabilidade } from '../vantagem/vantagem.ts';
import { el, svg } from './dom.ts';
import { NOMES_DOS_EFEITOS } from './efeitos.ts';

const LARGURA = 320;
const ALTURA = 110;
/** Espaço para os pontos das pontas não ficarem cortados. */
const FOLGA = 8;
/** Um dedo não acerta num ponto pequeno: a esta distância, em píxeis, vai para o erro mais perto. */
const ALCANCE = 16;

const MARCADOS: readonly Efeito[] = ['imprecisa', 'erro', 'erro-grave'];
const PLURAL: Partial<Record<Efeito, string>> = {
  imprecisa: 'imprecisas',
  erro: 'erros',
  'erro-grave': 'erros graves',
};

export interface GraficoDaVantagem {
  elemento: HTMLElement;
  /** Mostra em que jogada estás. */
  marcar(n: number): void;
}

/** A tua vantagem ao longo da partida: em cima estás a ganhar, em baixo estás a perder. */
export function graficoDaVantagem(
  /** Os pontos de cada posição, do teu lado. Os que não se sabem ficam de fora. */
  pontos: readonly (number | undefined)[],
  minhas: readonly JogadaAvaliada[],
  aoIr: (n: number) => void,
): GraficoDaVantagem {
  const x = (n: number) => FOLGA + (n / Math.max(1, pontos.length - 1)) * (LARGURA - 2 * FOLGA);
  const y = (p: number) => FOLGA + (1 - probabilidade(p) / 100) * (ALTURA - 2 * FOLGA);
  const meio = y(0);
  const sabidos = pontos.flatMap((p, n) => (p === undefined ? [] : [{ n, x: x(n), y: y(p) }]));
  const caminho = sabidos.map((s, i) => `${i ? 'L' : 'M'}${s.x.toFixed(1)} ${s.y.toFixed(1)}`).join('');
  const erros = minhas.filter((m) => !eBoa(m.efeito));

  const aqui = svg('line', { class: 'aqui', y1: 0, y2: ALTURA });
  const desenho = svg(
    'svg',
    { viewBox: `0 0 ${LARGURA} ${ALTURA}`, role: 'img', 'aria-label': resumo(erros) },
    svg('line', { class: 'meio', x1: 0, x2: LARGURA, y1: meio, y2: meio }),
    aqui,
  );
  if (sabidos.length > 1) {
    const [primeiro, ultimo] = [sabidos[0]!, sabidos.at(-1)!];
    desenho.append(
      svg('path', { class: 'area', d: `${caminho}L${ultimo.x} ${meio}L${primeiro.x} ${meio}Z` }),
      svg('path', { class: 'linha', d: caminho }),
    );
  }
  desenho.append(
    ...erros.map((e) => svg('circle', { class: `ponto ${e.efeito}`, cx: x(e.n), cy: y(e.depois), r: 5 })),
  );

  /** A jogada mais perto do sítio onde tocaste, com preferência pelos erros marcados. */
  function maisPerto(e: PointerEvent): number {
    const caixa = desenho.getBoundingClientRect();
    const escala = LARGURA / caixa.width;
    const onde = (e.clientX - caixa.left) * escala;
    const distancia = (n: number) => Math.abs(x(n) - onde);
    const erro = erros.map((m) => m.n).sort((a, b) => distancia(a) - distancia(b))[0];
    if (erro !== undefined && distancia(erro) <= ALCANCE * escala) return erro;
    return sabidos.reduce((melhor, s) => (distancia(s.n) < distancia(melhor) ? s.n : melhor), sabidos[0]?.n ?? 0);
  }
  desenho.addEventListener('click', (e) => aoIr(maisPerto(e as PointerEvent)));

  const dica = el('p', { className: 'nota' });
  const DICA = 'Toca num ponto para veres essa jogada no tabuleiro.';
  dica.textContent = DICA;
  desenho.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const n = maisPerto(e);
    const minha = minhas.find((m) => m.n === n);
    if (minha) dica.textContent = `${jogadaComNumero(n, minha.lance.san)}: ${NOMES_DOS_EFEITOS[minha.efeito].toLowerCase()}`;
    else dica.textContent = DICA;
  });
  desenho.addEventListener('pointerleave', () => (dica.textContent = DICA));

  return {
    elemento: el(
      'div',
      { className: 'pista grafico' },
      el('p', {}, el('strong', {}, 'A tua vantagem')),
      el('p', { className: 'eixo' }, 'Em cima: tu a ganhar'),
      desenho,
      el('p', { className: 'eixo' }, 'Em baixo: o adversário a ganhar'),
      legenda(erros),
      dica,
    ),
    marcar(n) {
      aqui.setAttribute('x1', String(x(n)));
      aqui.setAttribute('x2', String(x(n)));
    },
  };
}

const contar = (erros: readonly JogadaAvaliada[]) =>
  MARCADOS.map((efeito) => ({ efeito, quantos: erros.filter((e) => e.efeito === efeito).length }));

const porExtenso = (efeito: Efeito, quantos: number): string =>
  `${quantos} ${quantos === 1 ? NOMES_DOS_EFEITOS[efeito].toLowerCase() : PLURAL[efeito]}`;

const resumo = (erros: readonly JogadaAvaliada[]): string =>
  `Gráfico da tua vantagem. Fizeste ${contar(erros)
    .map(({ efeito, quantos }) => porExtenso(efeito, quantos))
    .join(', ')}.`;

function legenda(erros: readonly JogadaAvaliada[]): HTMLElement {
  if (erros.length === 0) return el('p', {}, 'Não fizeste nenhum erro nesta partida.');
  return el(
    'p',
    { className: 'legenda' },
    ...contar(erros).map(({ efeito, quantos }) =>
      el('span', { className: `selo ${efeito}` }, porExtenso(efeito, quantos)),
    ),
  );
}
