import type { Progresso } from '../progresso/progresso.ts';
import { Jogo, type Lance } from '../regras/jogo.ts';
import type { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { eErro, jogadasAvaliadas, type JogadaAvaliada } from '../vantagem/efeito.ts';
import { vantagens } from '../vantagem/vantagens.ts';
import { jogoDaSequencia } from '../explicar/sequencia.ts';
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

/**
 * Passa pelos teus erros de uma partida já analisada, um a um, até achares uma jogada melhor. Também é aqui que se sabe
 * que respostas ainda não se podem mostrar: as dos erros que ainda não resolveste.
 */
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
  /** Os erros já resolvidos, pela ordem na lista. */
  #resolvidos: Set<number>;
  #chaves: readonly string[];

  constructor(pedido: PedidoDeRevisao) {
    const { partida, avaliacoes, doRepertorio } = pedido;
    this.#pedido = pedido;
    const { cor, desde } = partida;
    const jogo = jogoDe(partida);
    this.erros = errosDe(jogo, cor, avaliacoes, doRepertorio, desde);
    this.#guardadas = partida.oportunidades !== undefined;
    this.#paraRever = paraRever({ jogo, cor, avaliacoes, doRepertorio, desde }, this.erros);
    this.#chaves = jogo.chaves;
    const { vistos = 0, erros = this.erros.length, resolvidos } = partida;
    // Se a app ganhou linhas novas, os erros podem já não ser os mesmos: recomeça-se, a não ser que já estivesse revista.
    const quais = vistos >= erros ? this.erros.keys() : erros === this.erros.length ? (resolvidos ?? Array(vistos).keys()) : [];
    this.#resolvidos = new Set([...quais].filter((i) => i < this.erros.length));
    this.atual = this.#porResolverDepoisDe(-1);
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
    minhas.atualizar(partida.id, { analise, erros: this.erros.length, vistos: 0, resolvidos: undefined, oportunidades: oportunidades.length });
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

  /** Depois deste, não há mais nenhum para ver? */
  get eOUltimo(): boolean {
    return this.#repetida ? this.atual >= this.erros.length - 1 : this.porResolver === 0;
  }

  /** Quantos erros já resolveste, e quantos faltam. */
  get resolvidos(): number {
    return this.#resolvidos.size;
  }

  get porResolver(): number {
    return this.erros.length - this.#resolvidos.size;
  }

  /**
   * A jogada `n` é um erro teu que ainda não resolveste? Então a melhor não se mostra em lado nenhum: primeiro tentas tu.
   * É a única regra, e vale na revisão, no resumo e no fim das partidas contra o bot.
   */
  respostaEscondida(n: number): boolean {
    const i = this.erros.findIndex((erro) => erro.n === n);
    return i >= 0 && !this.#resolvidos.has(i);
  }

  /** O mesmo, por posição: na partida pode ter aparecido mais do que uma vez, e a melhor jogada é a mesma. */
  escondidaEm(chave: string): boolean {
    return this.erros.some(({ n }) => this.#chaves[n - 1] === chave && this.respostaEscondida(n));
  }

  /** Corta uma sequência antes de ela mostrar a resposta de um erro por resolver, mesmo que lá chegue por outra ordem. */
  semRespostas(fen: string, sequencia: readonly string[]): string[] {
    const ate = jogoDaSequencia(fen, sequencia).chaves.findIndex((chave) => this.escondidaEm(chave));
    return sequencia.slice(0, ate < 0 ? undefined : ate);
  }

  /** Vai a um erro à tua escolha: o da jogada `n`. */
  irAoErro(n: number): void {
    const i = this.erros.findIndex((erro) => erro.n === n);
    if (i < 0) return;
    this.atual = i;
    this.#abrir();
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

  /** Pediste para ver a resposta. Fica resolvido, mas conta como ajuda. */
  desistirDe(n: number): void {
    if (this.erro?.n !== n) this.irAoErro(n);
    this.repetir();
    this.comAjuda = true;
    this.acertar();
  }

  repetir(): void {
    if (this.tentativa) this.jogo.desfazer();
  }

  /** Achaste uma jogada boa. */
  acertar(): void {
    const { partida, minhas, progresso } = this.#pedido;
    if (!this.comAjuda) this.aPrimeira++;
    if (this.#repetida || this.#resolvidos.has(this.atual)) return;
    this.#resolvidos.add(this.atual);
    const quais = [...this.#resolvidos].sort((a, b) => a - b);
    // Quase sempre são seguidos, e então basta saber quantos.
    const seguidos = quais.every((i, k) => i === k);
    minhas.atualizar(partida.id, { vistos: quais.length, resolvidos: seguidos ? undefined : quais });
    progresso.responderAoErro({ fen: this.jogo.vista(this.erro!.n - 1).fen }, !this.comAjuda);
  }

  /** O que falta resolver a seguir a este ou, se não houver, o primeiro dos que ficaram para trás. */
  seguinte(): void {
    this.atual = this.#repetida ? this.atual + 1 : this.#porResolverDepoisDe(this.atual);
    this.#abrir();
  }

  #porResolverDepoisDe(i: number): number {
    const faltam = [...this.erros.keys()].filter((k) => !this.#resolvidos.has(k));
    return faltam.find((k) => k > i) ?? faltam[0] ?? this.erros.length;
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
