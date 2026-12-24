import type { DiaDeTreino } from '../progresso/diario.ts';
import { daquiA } from '../progresso/erros.ts';
import { el } from './dom.ts';

const data = (dia: Date, estilo: Intl.DateTimeFormatOptions) => dia.toLocaleDateString('pt-PT', estilo);
export const porExtenso = (dia: Date): string => data(dia, { weekday: 'long', day: 'numeric', month: 'long' });
/** "2026-12-23" no relógio do aparelho. */
export const lerDia = (dia: string): Date => new Date(`${dia}T00:00:00`);

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Os mesmos números numa tabela, para quem não vê o desenho. */
function emNumeros(cabecalho: string[], linhas: string[][]): HTMLElement {
  return el(
    'details',
    { className: 'numeros' },
    el('summary', {}, 'Ver em números'),
    el(
      'table',
      {},
      el('thead', {}, el('tr', {}, ...cabecalho.map((c) => el('th', { scope: 'col' }, c)))),
      el('tbody', {}, ...linhas.map((l) => el('tr', {}, ...l.map((c) => el('td', {}, c))))),
    ),
  );
}

/** Passar o rato ou tocar numa parte do desenho escreve por baixo o que ela é. */
function comLegenda(desenho: HTMLElement, partes: readonly HTMLElement[], textos: readonly string[], normal: string): HTMLElement {
  const legenda = el('p', { className: 'nota' }, normal);
  const mostrar = (e: Event) => {
    const i = partes.findIndex((p) => p.contains(e.target as Node));
    partes.forEach((p, n) => p.classList.toggle('escolhida', n === i));
    legenda.textContent = textos[i] ?? normal;
  };
  desenho.addEventListener('pointerover', mostrar);
  desenho.addEventListener('pointerdown', mostrar);
  desenho.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return; // No telemóvel, o que tocaste fica escrito.
    partes.forEach((p) => p.classList.remove('escolhida'));
    legenda.textContent = normal;
  });
  return el('div', {}, desenho, legenda);
}

/** Uma barra por dia: quantas linhas voltam. */
export function barrasDosDias(quantas: readonly number[], agora = Date.now()): HTMLElement[] {
  const dias = quantas.map((_, i) => new Date(daquiA(i, agora)));
  const maior = Math.max(...quantas);
  const qualOMaior = quantas.indexOf(maior);
  const colunas = quantas.map((n, i) => {
    const barra = el('span', { className: 'coluna' });
    // O espaço do número sai da conta, para as barras ficarem mesmo na proporção.
    barra.style.height = `calc((100% - var(--numero)) * ${n / maior})`;
    return el(
      'li',
      {},
      // Só hoje e o dia mais cheio levam o número: os outros veem-se ao tocar.
      el('span', { className: 'alto' }, n > 0 && (i === 0 || i === qualOMaior) && el('small', {}, String(n)), barra),
      el('small', {}, i === 0 ? 'hoje' : String(dias[i]!.getDate())),
    );
  });
  const textos = quantas.map((n, i) => `${i === 0 ? 'Hoje' : porExtenso(dias[i]!)}: ${contar(n, 'linha', 'linhas')}.`);
  const total = quantas.reduce((a, b) => a + b, 0);
  const desenho = el('ul', { className: 'dias' }, ...colunas);
  desenho.setAttribute('aria-hidden', 'true');
  return [
    comLegenda(desenho, colunas, textos, `Ao todo, ${contar(total, 'linha', 'linhas')}. Toca numa barra para veres o dia.`),
    emNumeros(['Dia', 'Linhas'], quantas.map((n, i) => [i === 0 ? 'Hoje' : porExtenso(dias[i]!), String(n)])),
  ];
}

const DIAS_DA_SEMANA = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
/** A partir de quantas coisas feitas um dia ganha um tom mais forte. */
const TONS = [1, 5, 12, 20];

/** Um quadrado por dia, uma fila por semana: quanto mais forte, mais treinaste. */
export function quadroDosDias(dias: readonly (DiaDeTreino & { dia: string })[]): HTMLElement[] {
  const feito = ({ linhas, puzzles, erros }: DiaDeTreino) => linhas + puzzles + erros;
  const descrever = (d: DiaDeTreino) =>
    [
      d.linhas > 0 && contar(d.linhas, 'linha', 'linhas'),
      d.puzzles > 0 && contar(d.puzzles, 'puzzle', 'puzzles'),
      d.erros > 0 && contar(d.erros, 'erro teu', 'erros teus'),
    ]
      .filter(Boolean)
      .join(', ') || 'sem treino';

  const quadrados = dias.map((d) => el('li', { className: `tom-${TONS.filter((t) => feito(d) >= t).length}` }));
  const desenho = el(
    'ul',
    { className: 'quadro' },
    ...DIAS_DA_SEMANA.map((letra) => el('li', { className: 'letra' }, letra)),
    ...quadrados,
  );
  desenho.setAttribute('aria-hidden', 'true');
  // O primeiro dia cai na coluna do seu dia da semana (segunda é a primeira).
  quadrados[0]!.style.gridColumnStart = String(((lerDia(dias[0]!.dia).getDay() + 6) % 7) + 1);

  const treinados = dias.filter((d) => feito(d) > 0);
  const textos = dias.map((d) => `${porExtenso(lerDia(d.dia))}: ${descrever(d)}.`);
  return [
    comLegenda(desenho, quadrados, textos, `Treinaste em ${treinados.length} dos últimos ${dias.length} dias.`),
    treinados.length > 0
      ? emNumeros(['Dia', 'O que fizeste'], treinados.toReversed().map((d) => [porExtenso(lerDia(d.dia)), descrever(d)]))
      : el('span', {}),
  ];
}
