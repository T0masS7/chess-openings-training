import { el } from './dom.ts';

/** Cores do Lichess, com o nome que têm no chessground. */
export type CorDoDesenho = 'green' | 'red' | 'blue' | 'yellow';

const CORES: readonly { cor: CorDoDesenho; nome: string }[] = [
  { cor: 'green', nome: 'Verde' },
  { cor: 'red', nome: 'Vermelho' },
  { cor: 'blue', nome: 'Azul' },
  { cor: 'yellow', nome: 'Amarelo' },
];

/** As teclas mandam na cor, como no Lichess: Shift ou Ctrl, Alt, ou as duas juntas. */
export function corDoEvento(
  e: Partial<Pick<MouseEvent, 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'>>,
  escolhida: CorDoDesenho,
): CorDoDesenho {
  const a = e.shiftKey || e.ctrlKey;
  const b = e.altKey || e.metaKey;
  return a && b ? 'yellow' : a ? 'red' : b ? 'blue' : escolhida;
}

/** O que a barra pede ao tabuleiro. */
export interface Desenhavel {
  modoDesenhar: boolean;
  corDoDesenho: CorDoDesenho;
  limparDesenhos(): void;
}

export interface BarraDeDesenho {
  /** Botão que liga e desliga o modo de desenho. */
  botao: HTMLButtonElement;
  /** Cores e "Limpar". Só aparece quando faz falta. */
  elemento: HTMLElement;
  /** Quantos desenhos há agora no tabuleiro. */
  contar(quantos: number): void;
}

/** O tabuleiro só existe depois de entrar na página, por isso pede-se quando é preciso. */
export function barraDeDesenho(tabuleiro: () => Desenhavel): BarraDeDesenho {
  let ligado = false;
  let quantos = 0;

  const botao = el('button', { type: 'button', onclick: () => ligar(!ligado) }, 'Desenhar');
  const amostras = CORES.map(({ cor, nome }) => {
    const amostra = el('button', { type: 'button', title: nome, onclick: () => escolher(cor) });
    amostra.className = `cor ${cor}`;
    amostra.setAttribute('aria-label', nome);
    return amostra;
  });
  const cores = el('div', { className: 'cores' }, ...amostras);
  cores.setAttribute('role', 'group');
  cores.setAttribute('aria-label', 'Cor do desenho');
  const limpar = el(
    'button',
    { type: 'button', className: 'limpar', onclick: () => tabuleiro().limparDesenhos() },
    'Limpar',
  );
  const elemento = el('div', { className: 'barra-desenho' }, cores, limpar);

  function ligar(novo: boolean): void {
    ligado = novo;
    tabuleiro().modoDesenhar = ligado;
    mostrar();
  }

  function escolher(cor: CorDoDesenho): void {
    tabuleiro().corDoDesenho = cor;
    marcar(cor);
  }

  function marcar(escolhida: CorDoDesenho): void {
    amostras.forEach((a, i) => a.setAttribute('aria-pressed', String(CORES[i]!.cor === escolhida)));
  }

  function mostrar(): void {
    botao.setAttribute('aria-pressed', String(ligado));
    cores.hidden = !ligado;
    limpar.disabled = quantos === 0;
    // No PC desenha-se com o botão direito sem ligar o modo: "Limpar" tem de aparecer na mesma.
    elemento.hidden = !ligado && quantos === 0;
  }

  marcar('green');
  mostrar();
  return {
    botao,
    elemento,
    contar(novos) {
      quantos = novos;
      mostrar();
    },
  };
}
