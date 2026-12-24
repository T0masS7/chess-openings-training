import { botaoVoltar } from './botao-voltar.ts';
import { el } from './dom.ts';
import { botao, type Tom } from './mesa.ts';
import { faixaDoPasso, type Passo } from './passo.ts';

export interface PedidoDaMesaSimples {
  titulo: string;
  className?: string;
  /** Só quando faz parte do treino de hoje. */
  passo?: Passo | undefined;
  /** Por cima da mensagem. */
  topo?: HTMLElement[];
  /** Por baixo do tabuleiro. */
  painel?: HTMLElement[];
  aoVoltar(): void;
}

/** Um tabuleiro com uma mensagem por cima e botões por baixo, para os jogos rápidos e os finais. */
export function mesaSimples({ titulo, className = '', passo, topo = [], painel = [], aoVoltar }: PedidoDaMesaSimples) {
  const caixa = el('div', { className: 'tabuleiro' });
  const mensagem = el('p', { className: 'mensagem' });
  mensagem.setAttribute('role', 'status');
  const nome = el('h1', {}, titulo);
  const botoes = el('div', { className: 'botoes' });

  return {
    caixa,
    elemento: el(
      'main',
      { className: `treino ${className}` },
      el('header', {}, botaoVoltar(aoVoltar), nome, el('span', { className: 'redondo' })),
      el('div', { className: 'mensagens' }, passo && faixaDoPasso(passo), ...topo, mensagem),
      el('div', { className: 'mesa' }, caixa),
      el('div', { className: 'painel' }, ...painel),
      el('div', { className: 'barra' }, botoes),
    ),

    chamar: (novo: string) => void (nome.textContent = novo),

    dizer(texto: string | Node, tom: Tom = 'normal', nota = ''): void {
      mensagem.className = `mensagem ${tom}`;
      mensagem.replaceChildren(typeof texto === 'string' ? el('span', {}, texto) : texto, nota && el('small', {}, nota));
    },

    /** Troca os botões todos. O primeiro é o principal. */
    mostrarBotoes(...quais: [nome: string, aoTocar: () => void][]): void {
      botoes.replaceChildren(...quais.map(([n, aoTocar], i) => botao(n, aoTocar, i === 0 ? 'principal' : '')));
    },
  };
}
