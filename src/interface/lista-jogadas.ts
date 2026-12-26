import type { Lance } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import { NOMES_DAS_CLASSES, type Classe } from '../vantagem/classe.ts';
import { el } from './dom.ts';
import { icone, type NomeDoIcone } from './icones.ts';
import { medirPassos, poucoMovimento } from './movimento.ts';
import { sinal } from './sinais.ts';

export interface ListaDeJogadas {
  lista: HTMLElement;
  /** Botões de início, trás, frente e fim. */
  navegacao: HTMLElement;
  /**
   * `posicao` é quantas jogadas já estão feitas no tabuleiro que se vê (0 = posição inicial). `sinais` diz que
   * jogadas levam um ícone ao lado, pelo seu número. Só mexe no que mudou desde a última vez.
   */
  mostrar(historico: readonly Lance[], posicao: number, ultimaErrada: boolean, sinais?: SinaisDaLista): void;
  andar(passo: Passo): void;
}

export type SinaisDaLista = ReadonlyMap<number, Classe>;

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

/** Quantas jogadas são iguais desde o começo. */
export function iguais(antes: readonly string[], agora: readonly string[]): number {
  const i = antes.findIndex((uci, n) => uci !== agora[n]);
  return i < 0 ? antes.length : i;
}

/** Liga as setas do teclado a uma lista. Se `andar` devolver falso, a tecla fica para a página. Devolve a função que as desliga. */
export function ligarTeclado({ andar }: { andar(passo: Passo): void | boolean }): () => void {
  function aoTeclar(e: KeyboardEvent): void {
    const passo = TECLAS[e.key];
    if (!passo || e.altKey || e.ctrlKey || e.metaKey) return;
    // Na barra da força do bot e nas caixas de texto, as setas são delas.
    if (e.target instanceof HTMLInputElement) return;
    if (andar(passo) !== false) e.preventDefault();
  }
  document.addEventListener('keydown', aoTeclar);
  return () => document.removeEventListener('keydown', aoTeclar);
}

/**
 * As jogadas da partida. Tocar numa, ou usar as setas, chama `aoIr` com a posição a ver.
 * `nomeDoFim` é o que o último botão faz. `aoTocar` só se chama ao tocar numa jogada, em vez de `aoIr`.
 */
export function listaDeJogadas(aoIr: (posicao: number) => void, nomeDoFim = 'Voltar ao jogo', aoTocar = aoIr): ListaDeJogadas {
  const passos: readonly { passo: Passo & NomeDoIcone; nome: string }[] = [
    { passo: 'inicio', nome: 'Início da linha' },
    { passo: 'anterior', nome: 'Jogada anterior' },
    { passo: 'seguinte', nome: 'Jogada seguinte' },
    { passo: 'fim', nome: nomeDoFim },
  ];
  let feitas: string[] = [];
  let atual = 0;
  const botoes: HTMLButtonElement[] = [];
  /** O ícone que cada botão tem agora. */
  const comSinal = new Map<HTMLButtonElement, Classe>();
  let marcado: HTMLButtonElement | undefined;
  let riscado: HTMLButtonElement | undefined;
  let porDeslizar = 0;
  const depressa = medirPassos();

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
    const novo = destino(passo, atual, feitas.length);
    if (novo !== atual) aoIr(novo);
  }

  /** Tira o que já não está na partida e junta o que é novo. O resto fica quieto. */
  function acertar(historico: readonly Lance[]): void {
    const agora = historico.map(({ uci }) => uci);
    const comuns = iguais(feitas, agora);
    while (botoes.length > comuns) {
      const botao = botoes.pop()!;
      comSinal.delete(botao);
      // A primeira de cada par leva a linha toda.
      (botoes.length % 2 === 0 ? botao.parentElement! : botao).remove();
    }
    for (const { san } of historico.slice(comuns)) {
      const n = botoes.length + 1;
      const botao = el('button', { type: 'button', onclick: () => aoTocar(n) }, notacaoPortuguesa(san));
      if (n % 2 === 1) lista.append(el('li', {}, botao));
      else lista.lastElementChild!.append(botao);
      botoes.push(botao);
    }
    feitas = agora;
  }

  function porSinais(sinais: SinaisDaLista): void {
    botoes.forEach((botao, i) => {
      const classe = sinais.get(i + 1);
      if (classe === comSinal.get(botao)) return;
      while (botao.childNodes.length > 1) botao.lastChild!.remove();
      if (classe) {
        botao.append(sinal(classe), el('span', { className: 'so-leitor' }, `, ${NOMES_DAS_CLASSES[classe][0]}`));
        comSinal.set(botao, classe);
      } else comSinal.delete(botao);
    });
  }

  function marcar(botao: HTMLButtonElement | undefined): void {
    if (botao === marcado) return;
    marcado?.removeAttribute('aria-current');
    botao?.setAttribute('aria-current', 'step');
    marcado = botao;
  }

  function riscar(botao: HTMLButtonElement | undefined): void {
    if (botao === riscado) return;
    riscado?.classList.remove('errada');
    botao?.classList.add('errada');
    riscado = botao;
  }

  /**
   * Põe a jogada atual a meio da lista. Só desliza a lista, nunca a página, e uma vez por imagem. A andar depressa,
   * só quando ela sai da vista: deslizar a cada passo era o que mais pesava.
   */
  function deslizar(): void {
    porDeslizar ||= requestAnimationFrame(() => {
      porDeslizar = 0;
      const devagar = !depressa();
      if (!marcado) return lista.scrollTo({ left: 0, top: 0, behavior: 'instant' });
      const { clientWidth: largura, clientHeight: altura } = lista;
      const [caixa, botao] = [lista.getBoundingClientRect(), marcado.getBoundingClientRect()];
      const [x, y] = [botao.left - caixa.left - lista.clientLeft, botao.top - caixa.top - lista.clientTop];
      // Com folga para mais uma jogada: assim a próxima também não chega a sair.
      const folgado = (onde: number, tamanho: number, total: number) => {
        const folga = Math.min(tamanho, Math.max(0, total - tamanho) / 2);
        return onde >= folga && onde + tamanho + folga <= total;
      };
      if (!devagar && folgado(x, botao.width, largura) && folgado(y, botao.height, altura)) return;
      // O que falta andar para ela ficar a meio.
      const [left, top] = [x - (largura - botao.width) / 2, y - (altura - botao.height) / 2];
      const perto = Math.abs(left) <= largura && Math.abs(top) <= altura;
      lista.scrollBy({ left, top, behavior: perto && devagar && !poucoMovimento() ? 'smooth' : 'instant' });
    });
  }

  return {
    lista,
    navegacao,
    andar,
    mostrar(historico, posicao, ultimaErrada, sinais = new Map()) {
      acertar(historico);
      porSinais(sinais);
      const total = historico.length;
      atual = posicao;
      marcar(botoes[posicao - 1]);
      riscar(ultimaErrada ? botoes.at(-1) : undefined);
      deslizar();
      const comFoco = setas.findIndex((s) => s === document.activeElement);
      setas.forEach((s, i) => (s.disabled = destino(passos[i]!.passo, posicao, total) === posicao));
      // Um botão desligado perde o foco: com o teclado, passa-se para a seta contrária.
      if (setas[comFoco]?.disabled) setas[comFoco < 2 ? 2 : 1]!.focus({ preventScroll: true });
      navegacao.classList.toggle('no-passado', posicao < total);
    },
  };
}
