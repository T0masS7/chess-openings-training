import type { Lance } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import { el } from './dom.ts';
import { icone, type NomeDoIcone } from './icones.ts';

export interface ListaDeJogadas {
  lista: HTMLElement;
  /** Botões de início, trás, frente e fim. */
  navegacao: HTMLElement;
  /** `posicao` é quantas jogadas já estão feitas no tabuleiro que se vê (0 = posição inicial). */
  mostrar(historico: readonly Lance[], posicao: number, ultimaErrada: boolean): void;
  andar(passo: Passo): void;
}

export type Passo = 'inicio' | 'anterior' | 'seguinte' | 'fim';

/** Setas do teclado, para quem está no PC. */
const TECLAS: Partial<Record<string, Passo>> = {
  ArrowLeft: 'anterior',
  ArrowRight: 'seguinte',
  Home: 'inicio',
  End: 'fim',
};

export const destino = (passo: Passo, posicao: number, total: number): number =>
  ({
    inicio: 0,
    anterior: Math.max(0, posicao - 1),
    seguinte: Math.min(total, posicao + 1),
    fim: total,
  })[passo];

/** Liga as setas do teclado a uma lista. Devolve a função que as desliga. */
export function ligarTeclado({ andar }: Pick<ListaDeJogadas, 'andar'>): () => void {
  function aoTeclar(e: KeyboardEvent): void {
    const passo = TECLAS[e.key];
    if (!passo || e.altKey || e.ctrlKey || e.metaKey) return;
    // Na barra da força do bot e nas caixas de texto, as setas são delas.
    if (e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    andar(passo);
  }
  document.addEventListener('keydown', aoTeclar);
  return () => document.removeEventListener('keydown', aoTeclar);
}

/**
 * As jogadas da partida. Tocar numa, ou usar as setas, chama `aoIr` com a posição a ver.
 * `nomeDoFim` é o que o último botão faz.
 */
export function listaDeJogadas(aoIr: (posicao: number) => void, nomeDoFim = 'Voltar ao jogo'): ListaDeJogadas {
  const passos: readonly { passo: Passo & NomeDoIcone; nome: string }[] = [
    { passo: 'inicio', nome: 'Início da linha' },
    { passo: 'anterior', nome: 'Jogada anterior' },
    { passo: 'seguinte', nome: 'Jogada seguinte' },
    { passo: 'fim', nome: nomeDoFim },
  ];
  let feitas = '';
  let total = 0;
  let atual = 0;
  let botoes: HTMLButtonElement[] = [];

  const lista = el('ol', { className: 'jogadas' });
  lista.setAttribute('aria-label', 'Jogadas');

  const setas = passos.map(({ passo, nome }) => {
    const seta = el('button', { type: 'button', title: nome, onclick: () => andar(passo) }, icone(passo));
    seta.setAttribute('aria-label', nome);
    return seta;
  });
  const navegacao = el('div', { className: 'navegacao' }, ...setas);
  navegacao.setAttribute('role', 'group');
  navegacao.setAttribute('aria-label', 'Andar nas jogadas');

  function andar(passo: Passo): void {
    const novo = destino(passo, atual, total);
    if (novo !== atual) aoIr(novo);
  }

  function escrever(historico: readonly Lance[], ultimaErrada: boolean): void {
    botoes = historico.map((lance, i) =>
      el(
        'button',
        {
          type: 'button',
          className: ultimaErrada && i === historico.length - 1 ? 'errada' : '',
          onclick: () => aoIr(i + 1),
        },
        notacaoPortuguesa(lance.san),
      ),
    );
    const pares: HTMLElement[] = [];
    for (let i = 0; i < botoes.length; i += 2) pares.push(el('li', {}, ...botoes.slice(i, i + 2)));
    lista.replaceChildren(...pares);
  }

  return {
    lista,
    navegacao,
    andar,
    mostrar(historico, posicao, ultimaErrada) {
      // Só reescreve se as jogadas mudarem, para não perder o foco ao andar com o teclado.
      const agora = `${historico.map((l) => l.uci).join(' ')}${ultimaErrada ? '?' : ''}`;
      if (agora !== feitas) escrever(historico, ultimaErrada);
      feitas = agora;
      total = historico.length;
      atual = posicao;

      botoes.forEach((b, i) => {
        if (i === posicao - 1) b.setAttribute('aria-current', 'step');
        else b.removeAttribute('aria-current');
      });
      const visivel = botoes[posicao - 1];
      lista.scrollTo(
        visivel
          ? {
              left: visivel.offsetLeft - (lista.clientWidth - visivel.offsetWidth) / 2,
              top: visivel.offsetTop - (lista.clientHeight - visivel.offsetHeight) / 2,
            }
          : { left: 0, top: 0 },
      );
      setas.forEach((s, i) => (s.disabled = destino(passos[i]!.passo, posicao, total) === posicao));
      navegacao.classList.toggle('no-passado', posicao < total);
    },
  };
}
