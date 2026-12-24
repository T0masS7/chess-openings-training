import type { Cor } from '../regras/jogo.ts';
import type { Avaliada } from '../vantagem/avaliacoes.ts';
import { doLado, escreverVantagem, explicarVantagem, jogadasParaMate, probabilidade, type Explicacao } from '../vantagem/vantagem.ts';
import { el } from './dom.ts';
import { poucoMovimento } from './movimento.ts';

export interface OpcoesDaBarra {
  explicar?: Explicacao;
  /** O motor está mesmo a fazer estas contas? Sem isto, não se diz que está a pensar. */
  aPensar?: boolean;
  /** Estás a andar depressa pelas jogadas: o número vai logo para o valor final. */
  depressa?: boolean;
}

export interface BarraDeVantagem {
  /** A barra, para pôr ao lado do tabuleiro. */
  elemento: HTMLElement;
  /** O valor em peões ou "mate em N", para pôr por baixo do tabuleiro. */
  valor: HTMLElement;
  /** Sem avaliação, fica como estava. Só passado meio segundo é que se nota que está à espera. */
  mostrar(avaliada: Avaliada | undefined, opcoes?: OpcoesDaBarra): void;
  /** Muda o lado de quem joga. */
  virar(cor: Cor): void;
}

/** O mesmo tempo que a transição da barra, no estilo.css. */
const DURACAO_MS = 400;
const ESPERA_MS = 500;
/** Menos do que isto, em pontos de 0 a 100, não se vê: a barra só tremia. */
const DIFERENCA_MINIMA = 1;
/** Para lá de 10 peões, a barra já está cheia. */
const LIMITE = 1000;

/** Vale a pena mexer a barra? Compara com o sítio onde ela está, para as diferenças pequenas não se somarem. */
export const mexe = (onde: number | null, nova: number): boolean => onde === null || Math.abs(nova - onde) >= DIFERENCA_MINIMA;

/** O número a mostrar a meio do movimento: começa depressa e assenta, como a barra. `parte` vai de 0 a 1. */
export function aMeio(de: number, ate: number, parte: number): number {
  const limitar = (p: number) => Math.max(-LIMITE, Math.min(LIMITE, p));
  return limitar(de) + (limitar(ate) - limitar(de)) * (1 - (1 - parte) ** 3);
}

/** Como no Lichess: quanto mais cheia de baixo para cima, melhor estás. A tua cor fica em baixo. */
export function barraDeVantagem(cor: Cor, ligada: boolean): BarraDeVantagem {
  let atual = cor;
  /** Até onde vai a barra, de 0 a 100, e o valor que está escrito. */
  let onde: number | null = null;
  let escrito = 0;
  /** O valor para onde o número vai, ou onde já está. */
  let alvo: number | null = null;
  let aContar = 0;
  let espera: ReturnType<typeof setTimeout> | undefined;
  let pensa = false;

  const tua = el('span', { className: 'tua' });
  const elemento = el('div', { className: 'vantagem', hidden: !ligada }, tua);
  elemento.setAttribute('role', 'img');
  elemento.setAttribute('aria-label', 'Vantagem: ainda sem avaliação');
  const numero = el('strong', {}, '–');
  const porPalavras = el('small', {});
  const valor = el('p', { className: 'valor', hidden: !ligada }, numero, porPalavras);

  function virar(nova: Cor): void {
    if (nova !== atual) onde = alvo = null;
    atual = nova;
    elemento.classList.toggle('de-pretas', nova === 'pretas');
  }

  /** Põe este número, sem o contar. */
  function escrever(pontos: number): void {
    escrito = pontos;
    const texto = escreverVantagem(pontos);
    // Escrever o mesmo outra vez também obrigava a página a medir-se.
    if (numero.textContent !== texto) numero.textContent = texto;
  }

  /** Leva o número até `pontos` ao mesmo tempo que a barra, a partir do que está escrito agora. */
  function contar(pontos: number, logo: boolean): void {
    cancelAnimationFrame(aContar);
    const de = escrito;
    alvo = pontos;
    // Um mate não se conta: diz-se logo.
    if (logo || poucoMovimento() || jogadasParaMate(pontos) !== null) return escrever(pontos);
    const comeco = performance.now();
    const passo = (agora: number) => {
      const parte = Math.max(0, agora - comeco) / DURACAO_MS;
      if (parte >= 1) return escrever(pontos);
      escrever(aMeio(de, pontos, parte));
      aContar = requestAnimationFrame(passo);
    };
    aContar = requestAnimationFrame(passo);
  }

  /** Já passou meio segundo e continua sem valor. */
  function mostrarEspera(): void {
    for (const e of [elemento, valor]) {
      e.classList.toggle('a-pensar', pensa);
      e.classList.toggle('sem-valor', !pensa);
    }
    elemento.setAttribute('aria-label', pensa ? 'Vantagem: a calcular' : 'Vantagem: ainda sem avaliação');
  }

  function largarEspera(): void {
    clearTimeout(espera);
    espera = undefined;
    for (const e of [elemento, valor]) e.classList.remove('a-pensar', 'sem-valor');
  }

  function mostrar(avaliada: Avaliada | undefined, { explicar = explicarVantagem, aPensar = false, depressa = false }: OpcoesDaBarra = {}): void {
    if (!avaliada) {
      const mudou = aPensar !== pensa;
      pensa = aPensar;
      if (espera === undefined) espera = setTimeout(mostrarEspera, ESPERA_MS);
      else if (mudou && elemento.matches('.a-pensar, .sem-valor')) mostrarEspera();
      return;
    }
    largarEspera();
    const pontos = doLado(avaliada.pontos, atual);
    const nova = probabilidade(pontos);
    if (mexe(onde, nova)) {
      onde = nova;
      // Nunca chega às pontas, como no Lichess: mesmo a perder, ainda há jogo.
      tua.style.transform = `scaleY(${nova / 100})`;
    }
    // O mesmo valor outra vez não pode cortar a contagem a meio.
    if (pontos !== alvo) contar(pontos, depressa);
    const explicacao = explicar(pontos);
    porPalavras.textContent = explicacao;
    elemento.setAttribute('aria-label', `Vantagem: ${escreverVantagem(pontos)}, ${explicacao}`);
  }

  virar(cor);
  return { elemento, valor, mostrar, virar };
}
