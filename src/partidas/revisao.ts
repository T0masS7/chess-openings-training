import type { Progresso } from '../progresso/progresso.ts';
import { Jogo, type Lance } from '../regras/jogo.ts';
import type { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { eErro, jogadasAvaliadas, type JogadaAvaliada } from '../vantagem/efeito.ts';
import { vantagens } from '../vantagem/vantagens.ts';
import { errosDe, jogoDe } from './analisar.ts';
import type { MinhasPartidas } from './minhas-partidas.ts';
import { paraRever, tiposDosErros, type ParaRever } from './para-guardar.ts';
import { lancesDe, type Analise, type PartidaGuardada } from './partida-guardada.ts';

type DoRepertorio = (chave: string, uci: string) => boolean;

export interface PedidoDeRevisao {
  partida: PartidaGuardada;
  avaliacoes: Avaliacoes;
  doRepertorio: DoRepertorio;
  minhas: Pick<MinhasPartidas, 'atualizar'>;
  progresso: Pick<Progresso, 'guardarErros' | 'responderAoErro' | 'anotarFalhas'>;
}

/** Passa pelos teus erros de uma partida já analisada, um a um, até achares uma jogada melhor. */
export class Revisao {
  readonly erros: readonly JogadaAvaliada[];
  /** Em que erro vais. */
  atual: number;
  /** A partida até ao erro, com a tua tentativa se já a fizeste. */
  jogo = new Jogo();
  /** Quantos achaste sem falhar nem pedir ajuda, desta vez. */
  aPrimeira = 0;
  comAjuda = false;
  #pedido: PedidoDeRevisao;
  #paraRever: ParaRever;
  /** As oportunidades perdidas já estão em "Os meus erros"? */
  #guardadas: boolean;
  /** Só a primeira passagem conta para "Os meus erros". */
  #repetida = false;

  constructor(pedido: PedidoDeRevisao) {
    const { partida, avaliacoes, doRepertorio } = pedido;
    this.#pedido = pedido;
    const { cor, desde } = partida;
    const jogo = jogoDe(partida);
    this.erros = errosDe(jogo, cor, avaliacoes, doRepertorio, desde);
    this.#guardadas = partida.oportunidades !== undefined;
    this.#paraRever = paraRever({ jogo, cor, avaliacoes, doRepertorio, desde }, this.erros);
    const { vistos = 0, erros = this.erros.length } = partida;
    // Se a app ganhou linhas novas, os erros podem já não ser os mesmos: recomeça-se, a não ser que já estivesse revista.
    if (vistos >= erros) this.atual = this.erros.length;
    else this.atual = erros === this.erros.length ? vistos : 0;
    this.#abrir();
  }

  /**
   * Guarda a análise acabada de fazer. O que mais custou vai para "Os meus erros". `contados` são os erros que já
   * entraram no diário, se voltaste atrás e acabaste a mesma partida outra vez. Os novos juntam-se a eles.
   */
  guardar(analise: Analise, contados?: Set<string>): void {
    const { partida, minhas, progresso } = this.#pedido;
    const { piores, oportunidades } = this.#paraRever;
    this.#guardadas = true;
    minhas.atualizar(partida.id, { analise, erros: this.erros.length, vistos: 0, oportunidades: oportunidades.length });
    progresso.guardarErros([...piores, ...oportunidades], partida.quando);
    const jogo = jogoDe(partida);
    const { chaves } = jogo;
    const novos = this.erros.filter(({ n, lance }) => !contados?.has(`${chaves[n - 1]} ${lance.uci}`));
    const outraVez = contados !== undefined && contados.size > 0;
    contados?.add('partida');
    for (const { n, lance } of novos) contados?.add(`${chaves[n - 1]} ${lance.uci}`);
    progresso.anotarFalhas(tiposDosErros(jogo, novos, analise), partida.quando || Date.now(), outraVez);
  }

  /** Quantos estão guardados em "Os meus erros". */
  get piores(): number {
    const { piores, oportunidades } = this.#paraRever;
    return piores.length + oportunidades.length - this.oportunidadesPorGuardar;
  }

  /** Uma partida analisada antes da 7.0: as oportunidades dela só vão para "Os meus erros" se quiseres. */
  get oportunidadesPorGuardar(): number {
    return this.#guardadas ? 0 : this.#paraRever.oportunidades.length;
  }

  guardarOportunidades(): void {
    const { partida, minhas, progresso } = this.#pedido;
    const { oportunidades } = this.#paraRever;
    progresso.guardarErros(oportunidades, partida.quando);
    this.#guardadas = true;
    minhas.atualizar(partida.id, { oportunidades: oportunidades.length });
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
    return agora !== undefined && !eErro(agora.efeito);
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
