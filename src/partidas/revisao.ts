import type { Progresso } from '../progresso/progresso.ts';
import { Jogo, type Lance } from '../regras/jogo.ts';
import type { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { eBoa, jogadasAvaliadas, type JogadaAvaliada } from '../vantagem/efeito.ts';
import { vantagens } from '../vantagem/vantagens.ts';
import { errosDe, jogoDe, osPiores } from './analisar.ts';
import type { MinhasPartidas } from './minhas-partidas.ts';
import { lancesDe, type Analise, type PartidaGuardada } from './partida-guardada.ts';

type DoRepertorio = (chave: string, uci: string) => boolean;

export interface PedidoDeRevisao {
  partida: PartidaGuardada;
  avaliacoes: Avaliacoes;
  doRepertorio: DoRepertorio;
  minhas: Pick<MinhasPartidas, 'atualizar'>;
  progresso: Pick<Progresso, 'guardarErros' | 'responderAoErro'>;
}

/** Passa pelos teus erros de uma partida já analisada, um a um, até achares uma jogada melhor. */
export class Revisao {
  readonly erros: readonly JogadaAvaliada[];
  /** Quantos destes vão para "Os meus erros". */
  readonly piores: number;
  /** Em que erro vais. */
  atual: number;
  /** A partida até ao erro, com a tua tentativa se já a fizeste. */
  jogo = new Jogo();
  /** Quantos achaste sem falhar nem pedir ajuda, desta vez. */
  aPrimeira = 0;
  comAjuda = false;
  #pedido: PedidoDeRevisao;
  /** Só a primeira passagem conta para "Os meus erros". */
  #repetida = false;

  constructor(pedido: PedidoDeRevisao) {
    const { partida, avaliacoes, doRepertorio } = pedido;
    this.#pedido = pedido;
    this.erros = errosDe(jogoDe(partida), partida.cor, avaliacoes, doRepertorio);
    this.piores = osPiores(this.erros).length;
    const { vistos = 0, erros = this.erros.length } = partida;
    // Se a app ganhou linhas novas, os erros podem já não ser os mesmos: recomeça-se, a não ser que já estivesse revista.
    if (vistos >= erros) this.atual = this.erros.length;
    else this.atual = erros === this.erros.length ? vistos : 0;
    this.#abrir();
  }

  /** Guarda a análise acabada de fazer. Os erros graves que mais custaram vão para "Os meus erros". */
  guardar(analise: Analise): void {
    const { partida, minhas, progresso } = this.#pedido;
    const jogo = jogoDe(partida);
    minhas.atualizar(partida.id, { analise, erros: this.erros.length, vistos: 0 });
    progresso.guardarErros(
      osPiores(this.erros).map(({ n, lance }) => ({ fen: jogo.vista(n - 1).fen, jogada: lance.uci })),
      partida.quando,
    );
  }

  get acabou(): boolean {
    return this.atual >= this.erros.length;
  }

  /** O que jogaste na partida nesta posição. */
  get erro(): JogadaAvaliada | undefined {
    return this.erros[this.atual];
  }

  get tentativa(): Lance | undefined {
    return this.erro && this.jogo.historico[this.erro.n - 1];
  }

  tentar(de: string, para: string, promocao?: string): Lance | null {
    return this.acabou || this.tentativa ? null : this.jogo.jogar(de, para, promocao);
  }

  /** A tentativa serve? Só depois de a posição nova estar avaliada. */
  get serve(): boolean {
    const { avaliacoes, doRepertorio, partida } = this.#pedido;
    const { erro, jogo } = this;
    if (!erro || this.tentativa?.uci === erro.lance.uci) return false;
    const minhas = jogadasAvaliadas(jogo, partida.cor, vantagens(jogo, avaliacoes), doRepertorio);
    const agora = minhas.find(({ n }) => n === erro.n);
    return agora !== undefined && eBoa(agora.efeito);
  }

  repetir(): void {
    if (this.tentativa) this.jogo.desfazer();
  }

  /** Achaste uma jogada boa. */
  acertar(): void {
    const { partida, minhas, progresso } = this.#pedido;
    if (!this.comAjuda) this.aPrimeira++;
    if (this.#repetida) return;
    minhas.atualizar(partida.id, { vistos: this.atual + 1 });
    progresso.responderAoErro({ fen: this.jogo.vista(this.erro!.n - 1).fen }, !this.comAjuda);
  }

  seguinte(): void {
    this.atual++;
    this.#abrir();
  }

  recomecar(): void {
    this.#repetida = true;
    this.aPrimeira = 0;
    this.atual = 0;
    this.#abrir();
  }

  #abrir(): void {
    const { partida } = this.#pedido;
    this.comAjuda = false;
    const lances = lancesDe(partida).slice(0, this.erro && this.erro.n - 1);
    this.jogo = jogoDe({ lances: lances.join(' ') });
  }
}
