import type { Origem } from '../treino/escolha.ts';

/** Um ecrã da app, com o que é preciso fazer quando entra e quando sai da página. */
export interface Ecra {
  elemento: HTMLElement;
  /** Já está na página: é aqui que o tabuleiro pode medir o seu tamanho. */
  iniciar?(): void;
  /** Vai sair: gravar o que falta e largar o teclado. */
  fechar?(): void | Promise<void>;
}

/** O que abrir. Fica guardado no histórico do navegador, por isso só leva dados simples. */
export interface Pagina {
  tipo:
    | 'inicio'
    | 'aberturas'
    | 'escolher'
    | 'abertura'
    | 'variante'
    | 'linha'
    | 'escapar'
    | 'perigos'
    | 'treino'
    | 'hoje'
    | 'praticar'
    | 'erros'
    | 'puzzles'
    | 'perigo'
    | 'sequencia'
    | 'coordenadas'
    | 'finais'
    | 'seguras'
    | 'castigar'
    | 'comer'
    | 'ganhos'
    | 'ganho'
    | 'final'
    | 'jogar'
    | 'contra'
    | 'contra-jogar'
    | 'partidas'
    | 'partida'
    | 'progresso'
    | 'nivel'
    | 'definicoes';
  origem?: Origem;
  /** Que final ou que partida. Em "jogar", `realista` escolhe o adversário. Em "contra-jogar", `surpresa` sorteia. */
  id?: string;
  /** Numa partida, começar já por tentar resolver este erro teu, pelo número da jogada. Com 0, o primeiro que falta. */
  erro?: number;
  /** Num treino, só as linhas em que chegou o dia de rever. */
  rever?: boolean;
}

interface Entrada {
  pagina: Pagina;
  /** Quantas páginas da app há para trás desta. */
  nivel: number;
  /** Até onde a página estava descida, para voltares ao mesmo sítio. */
  altura: number;
}

const INICIO: Entrada = { pagina: { tipo: 'inicio' }, nivel: 0, altura: 0 };

/**
 * Troca de ecrã e guarda cada um no histórico do navegador. Assim, o "voltar" do telemóvel vai
 * à página anterior em vez de fechar a app.
 */
export function navegacao(app: HTMLElement, criar: (pagina: Pagina) => Ecra) {
  let ecra: Ecra | null = null;
  let pedidos = 0;
  let aVoltar = false;

  const atual = (): Entrada => ({ ...INICIO, ...(history.state as Partial<Entrada> | null) });

  async function mostrar({ pagina, altura }: Entrada): Promise<void> {
    const pedido = ++pedidos;
    // Uma pergunta que tenha ficado aberta era da página que vai sair.
    document.querySelectorAll('dialog').forEach((d) => d.close());
    await ecra?.fechar?.();
    if (pedido !== pedidos) return; // Entretanto já se pediu outra página.
    ecra = criar(pagina);
    app.replaceChildren(ecra.elemento);
    window.scrollTo(0, altura);
    ecra.iniciar?.();
  }

  history.scrollRestoration = 'manual';
  window.addEventListener('popstate', () => {
    aVoltar = false;
    void mostrar(atual());
  });

  return {
    comecar: () => void mostrar(atual()),

    abrir(pagina: Pagina): void {
      const daqui = atual();
      const nova: Entrada = { pagina, nivel: daqui.nivel + 1, altura: 0 };
      history.replaceState({ ...daqui, altura: window.scrollY }, '');
      history.pushState(nova, '');
      void mostrar(nova);
    },

    /** Mostra outra página no lugar desta: o "voltar" não passa por aqui. */
    substituir(pagina: Pagina): void {
      const nova: Entrada = { ...atual(), pagina, altura: window.scrollY };
      history.replaceState(nova, '');
      void mostrar(nova);
    },

    voltar(): void {
      if (aVoltar) return; // Dois toques seguidos não podem recuar duas páginas.
      aVoltar = atual().nivel > 0;
      if (aVoltar) history.back();
      else void mostrar(INICIO);
    },

    /** Volta a desenhar a mesma página, porque os dados mudaram. Ficas no mesmo sítio. */
    async refrescar(): Promise<void> {
      const botoes = () => [...app.querySelectorAll('button')];
      const onde = botoes().indexOf(document.activeElement as HTMLButtonElement);
      await mostrar({ ...atual(), altura: window.scrollY });
      botoes()[onde]?.focus({ preventScroll: true });
    },
  };
}
