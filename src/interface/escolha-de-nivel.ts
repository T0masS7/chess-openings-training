import { NIVEIS, nivelNumero } from '../bot/niveis.ts';
import type { Definicoes } from './definicoes.ts';
import { el } from './dom.ts';

/** Botões de 1 a 5. A mudança vale logo a partir da próxima jogada do bot. */
export function escolhaDeNivel(definicoes: Definicoes): HTMLElement {
  const nome = el('small', {});
  const botoes = NIVEIS.map((n) => {
    const botao = el('button', { type: 'button', onclick: () => escolher(n.numero) }, String(n.numero));
    botao.setAttribute('aria-label', `Nível ${n.numero}: ${n.nome}`);
    return botao;
  });

  function escolher(numero: number): void {
    definicoes.nivel = numero;
    mostrar(numero);
  }

  function mostrar(numero: number): void {
    const nivel = nivelNumero(numero);
    nome.textContent = `Nível ${nivel.numero}: ${nivel.nome}`;
    botoes.forEach((b, i) => b.setAttribute('aria-pressed', String(NIVEIS[i] === nivel)));
  }

  mostrar(definicoes.nivel);
  const grupo = el('div', { className: 'nivel' }, el('div', { className: 'numeros' }, ...botoes), nome);
  grupo.setAttribute('role', 'group');
  grupo.setAttribute('aria-label', 'Nível do bot');
  return grupo;
}
