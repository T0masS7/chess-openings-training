import {
  explicarPerigo,
  PosicoesComPerigo,
  RondaDoPerigo,
  SEGUNDOS_DO_PERIGO,
  SEGUNDOS_POR_ENGANO,
  type PosicaoComPerigo,
} from '../praticar/perigos.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { PecaVigiada } from '../regras/perigo.ts';
import type { Vista } from '../regras/jogo.ts';
import { el, revelar } from './dom.ts';
import { mesaSimples } from './mesa-simples.ts';
import type { Ecra } from './navegacao.ts';
import type { Passo } from './passo.ts';
import { relogio } from './relogio.ts';
import type { Sons } from './sons.ts';
import { Tabuleiro, type Marca } from './tabuleiro.ts';

/** Para veres que as encontraste todas antes de a posição mudar. */
const ESPERA_MS = 450;

/** Fica fora do ecrã, para não repetir as posições se jogares várias vezes. */
const posicoes = new PosicoesComPerigo();

export interface PedidoDoPerigo {
  progresso: Progresso;
  sons: Sons;
  /** Só quando faz parte do treino de hoje. */
  passo?: Passo | undefined;
  aoVoltar(): void;
}

/** "O que está em perigo?": um minuto a tocar nas peças que se podem perder. */
export function ecraPerigo({ progresso, sons, passo, aoVoltar }: PedidoDoPerigo): Ecra {
  const saltar: [string, () => void][] = passo ? [['Saltar', passo.seguinte]] : [];
  let tabuleiro: Tabuleiro;
  let ronda = new RondaDoPerigo();
  let marcas = new Map<string, Marca>();
  let aJogar = false;
  let saiu = false;
  /** A próxima posição já se vai procurando enquanto resolves esta. */
  let proxima: Promise<PosicaoComPerigo>;

  const tempo = relogio(SEGUNDOS_DO_PERIGO, acabou);
  const pontos = el('p', { className: 'efeito' });
  const pista = el('div', { className: 'pista', hidden: true });
  const mesa = mesaSimples({
    titulo: 'O que está em perigo?',
    className: 'de-tocar',
    passo,
    topo: [tempo.elemento],
    painel: [el('div', { className: 'faixa' }, pontos), pista],
    aoVoltar,
  });

  const procurar = () => {
    proxima = posicoes.proxima(progresso.puzzles.nivel);
    proxima.catch(() => {}); // Trata-se quando for precisa.
  };

  function mostrarPontos(): void {
    const recorde = progresso.recorde('perigo');
    pontos.replaceChildren(
      `Encontradas: ${ronda.pontos}`,
      el('small', {}, recorde > 0 ? `recorde: ${recorde}` : ''),
    );
  }

  function pintar(casa: string, marca: Marca): void {
    marcas.set(casa, marca);
    tabuleiro.marcar(marcas);
  }

  /** No princípio e no fim não desce a página, para a mensagem de cima ficar à vista. */
  function explicar(titulo: string, pecas: readonly PecaVigiada[], descer = false): void {
    pista.replaceChildren(
      el('p', {}, el('strong', {}, titulo)),
      ...pecas.map((p) => el('p', {}, explicarPerigo(p))),
    );
    if (descer) revelar(pista);
    else pista.hidden = false;
  }

  /** Põe a posição seguinte no tabuleiro. Devolve falso se não conseguiu abrir os puzzles. */
  async function abrir(): Promise<boolean> {
    let posicao: PosicaoComPerigo;
    try {
      posicao = await proxima;
    } catch {
      if (saiu) return false;
      procurar();
      mesa.dizer('Não consegui abrir as posições.', 'desvio', 'Da primeira vez, é preciso internet.');
      if (passo) mesa.mostrarBotoes(...saltar);
      else mesa.mostrarBotoes(['Tentar outra vez', () => void apresentar()]);
      return false;
    }
    if (saiu) return false;
    ronda.abrir(posicao);
    marcas = new Map();
    const vista: Vista = { fen: posicao.fen, vez: posicao.cor, emXeque: false };
    tabuleiro.virar(posicao.cor);
    tabuleiro.mostrar(vista);
    tabuleiro.marcar(marcas);
    pista.hidden = true;
    procurar();
    return true;
  }

  /** Antes do relógio começar, um exemplo já resolvido. */
  async function apresentar(): Promise<void> {
    mesa.dizer('A abrir…');
    mostrarPontos();
    if (!(await abrir())) return;
    for (const p of ronda.faltam) marcas.set(p.casa, 'falta');
    tabuleiro.marcar(marcas);
    mesa.dizer(
      'Toca nas peças que se podem perder, tuas e dele.',
      'normal',
      `Tens ${SEGUNDOS_DO_PERIGO} segundos. Cada engano custa ${SEGUNDOS_POR_ENGANO}. Peões e reis não contam.`,
    );
    explicar('Exemplo: a laranja está o que se pode perder.', ronda.faltam);
    mesa.mostrarBotoes(['Começar', () => void comecar()], ...saltar);
  }

  async function comecar(): Promise<void> {
    ronda = new RondaDoPerigo();
    tempo.repor();
    mostrarPontos();
    await seguinte();
  }

  async function seguinte(): Promise<void> {
    if (!(await abrir())) return;
    perguntar();
    mesa.mostrarBotoes(['Não vejo mais', desistir]);
    aJogar = true;
    tempo.andar();
  }

  function perguntar(): void {
    const n = ronda.faltam.length;
    const verbo = ronda.achadas.length > 0 ? 'Falta' : 'Há';
    mesa.dizer(n === 1 ? `${verbo} 1 peça em perigo.` : `${verbo === 'Há' ? verbo : 'Faltam'} ${n} peças em perigo.`, 'normal', 'Tuas ou dele: toca nelas.');
  }

  function aoTocar(casa: string): void {
    const toque = aJogar ? ronda.tocar(casa) : null;
    if (!toque) return;
    const { peca, resultado } = toque;
    if (resultado === 'engano') {
      pintar(casa, 'errada');
      sons.tocar('erro');
      mesa.dizer(explicarPerigo(peca), 'desvio', `Menos ${SEGUNDOS_POR_ENGANO} segundos.`);
      return tempo.tirar(SEGUNDOS_POR_ENGANO);
    }
    pintar(casa, 'achada');
    mostrarPontos();
    sons.tocar('captura');
    if (ronda.faltam.length > 0) return perguntar();
    aJogar = false;
    tempo.parar();
    mesa.dizer('Estão todas!', 'certo');
    setTimeout(() => !saiu && void seguinte(), ESPERA_MS);
  }

  /** Mostra as que faltavam, com o relógio parado, para teres tempo de perceber. */
  function desistir(): void {
    if (!aJogar) return;
    aJogar = false;
    tempo.parar();
    mostrarFaltas(true);
    mesa.dizer('Vê com calma: o relógio está parado.', 'fora');
    mesa.mostrarBotoes(['Continuar', () => void seguinte()]);
  }

  function mostrarFaltas(descer = false): void {
    const { faltam } = ronda;
    for (const p of faltam) marcas.set(p.casa, 'falta');
    tabuleiro.marcar(marcas);
    if (faltam.length > 0) explicar(faltam.length === 1 ? 'Faltava esta:' : 'Faltavam estas:', faltam, descer);
  }

  function acabou(): void {
    aJogar = false;
    mostrarFaltas();
    const { pontos: n, enganos } = ronda;
    const recorde = progresso.baterRecorde('perigo', n);
    mostrarPontos();
    sons.tocar('fim');
    mesa.dizer(
      `Acabou o tempo! Encontraste ${n === 1 ? '1 peça' : `${n} peças`}.`,
      'fim',
      recorde ? 'É o teu novo recorde.' : `Enganos: ${enganos}. Antes de cada jogada tua, faz esta pergunta.`,
    );
    if (passo) mesa.mostrarBotoes([passo.ultimo ? 'Acabar' : 'Seguinte', passo.seguinte], ['Outra vez', () => void comecar()]);
    else mesa.mostrarBotoes(['Outra vez', () => void comecar()]);
  }

  return {
    elemento: mesa.elemento,
    iniciar: () => {
      tabuleiro = new Tabuleiro(mesa.caixa, 'brancas', undefined, { aoTocar });
      procurar();
      void apresentar();
    },
    fechar: () => {
      saiu = true;
      tempo.fechar();
      tabuleiro?.destruir();
    },
  };
}
