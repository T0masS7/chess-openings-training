import type { Cor } from '../regras/jogo.ts';
import type { Avaliada } from '../vantagem/avaliacoes.ts';
import { doLado, escreverVantagem, explicarVantagem, probabilidade, type Explicacao } from '../vantagem/vantagem.ts';
import { el } from './dom.ts';

export interface BarraDeVantagem {
  /** A barra, para pôr ao lado do tabuleiro. */
  elemento: HTMLElement;
  /** O valor em peões ou "mate em N", para pôr por baixo do tabuleiro. */
  valor: HTMLElement;
  /** Sem avaliação, fica como estava, mais apagada. */
  mostrar(avaliada: Avaliada | undefined, explicar?: Explicacao): void;
  /** Muda o lado de quem joga. */
  virar(cor: Cor): void;
}

/** Como no Lichess: quanto mais cheia de baixo para cima, melhor estás. A tua cor fica em baixo. */
export function barraDeVantagem(cor: Cor, ligada: boolean): BarraDeVantagem {
  let atual = cor;
  const tua = el('span', { className: 'tua' });
  const elemento = el('div', { className: 'vantagem', hidden: !ligada }, tua);
  elemento.setAttribute('role', 'img');
  const valor = el('p', { className: 'valor', hidden: !ligada });

  function virar(nova: Cor): void {
    atual = nova;
    elemento.classList.toggle('de-pretas', nova === 'pretas');
  }

  function mostrar(avaliada: Avaliada | undefined, explicar: Explicacao = explicarVantagem): void {
    elemento.classList.toggle('sem-valor', !avaliada);
    valor.classList.toggle('sem-valor', !avaliada);
    if (!avaliada) {
      elemento.setAttribute('aria-label', 'Vantagem: ainda sem avaliação');
      if (!valor.hasChildNodes()) valor.append(el('strong', {}, '–'));
      return;
    }
    const pontos = doLado(avaliada.pontos, atual);
    // Nunca chega às pontas, como no Lichess: mesmo a perder, ainda há jogo.
    tua.style.transform = `scaleY(${probabilidade(pontos) / 100})`;
    const [texto, explicacao] = [escreverVantagem(pontos), explicar(pontos)];
    elemento.setAttribute('aria-label', `Vantagem: ${texto}, ${explicacao}`);
    valor.replaceChildren(el('strong', {}, texto), el('small', {}, explicacao));
  }

  virar(cor);
  return { elemento, valor, mostrar, virar };
}
