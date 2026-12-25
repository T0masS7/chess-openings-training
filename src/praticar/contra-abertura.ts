import type { Aleatorio } from '../bot/bot-repertorio.ts';
import { ARMADILHAS } from '../niveis/corte.ts';
import type { Nivel } from '../niveis/niveis.ts';
import { saidaDoRepertorio } from '../partidas/saida.ts';
import { lancesDe, type PartidaGuardada } from '../partidas/partida-guardada.ts';
import { Jogo, type Cor, type Lance } from '../regras/jogo.ts';
import type { Abertura, Variante } from '../repertorio/catalogo.ts';
import { Repertorio } from '../repertorio/repertorio.ts';
import { ondeSeVe, retratoDaVariante, type Retrato } from '../repertorio/retrato.ts';
import { posicoes, type JogadaDaLinha, type Linha } from '../repertorio/tipos.ts';
import { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { eErro, efeitoDe, type Efeito } from '../vantagem/efeito.ts';
import { doLado } from '../vantagem/vantagem.ts';

/**
 * "Treinar contra uma abertura": o bot joga do lado da abertura e tu do outro. Aqui está o que ele escolhe e onde se
 * começa, sem nada de ecrãs. Usa sempre as linhas inteiras: o teu nível não as corta.
 */

export const outroLado = (cor: Cor): Cor => (cor === 'brancas' ? 'pretas' : 'brancas');
export const ladoDoBot = ({ linhas }: Pick<Abertura, 'linhas'>): Cor => linhas[0]!.cor;

/** Nestes grupos, a linha mostra como se castiga uma jogada do outro lado. Aqui, o outro lado és tu. */
const ERROS_TEUS: ReadonlySet<string> = new Set(['Castigar erros', 'Jogadas imprecisas']);
export const castigaOsTeusErros = (variante: string): boolean => ERROS_TEUS.has(variante);

/** O nome da linha dizia-te onde está a armadilha. */
const eSurpresa = ({ queda, nome, oficial }: Linha): boolean => queda !== undefined || /\btrap\b/i.test(`${nome} ${oficial?.nome ?? ''}`);

/** O nome a mostrar antes de jogares: "Armadilha 2" em vez do que ela é. */
export function nomeSemSurpresas(linha: Linha, daVariante: readonly Linha[]): string {
  if (!eSurpresa(linha)) return linha.nome;
  const surpresas = daVariante.filter(eSurpresa);
  return surpresas.length > 1 ? `Armadilha ${surpresas.indexOf(linha) + 1}` : 'Armadilha';
}

// ---------- Onde se começa ----------

const DAS_LINHAS = new Avaliacoes();
/** Quantas jogadas da linha o bot tem de ter por fazer: com menos, mal chegavas a jogar contra ela. */
const DO_BOT_POR_FAZER = 2;
/** Uma abertura importada pode ter uma variante só, e aí não há com que a comparar. */
const SEM_COMPARAR = 6;

const efeitos = new WeakMap<Linha, (Efeito | undefined)[]>();

/** O efeito de cada jogada da linha, para quem a fez. Só nas da app, que já vêm avaliadas. */
function efeitosDe(linha: Linha): (Efeito | undefined)[] {
  const feitos = efeitos.get(linha);
  if (feitos) return feitos;
  const pontos = [linha.jogadas[0]!.chave, ...posicoes(linha)].map((chave) => DAS_LINHAS.ler(chave)?.pontos);
  const novos = linha.jogadas.map(({ cor }, i) => {
    const [antes, depois] = [pontos[i], pontos[i + 1]];
    return antes === undefined || depois === undefined ? undefined : efeitoDe(doLado(antes, cor), doLado(depois, cor));
  });
  efeitos.set(linha, novos);
  return novos;
}

/** Quantas meias-jogadas estas linhas têm em comum com as outras, no começo. */
function comecoComum(linha: Linha, todas: readonly Linha[]): number {
  const comum = todas.map(({ jogadas }) => jogadas.findIndex((j, i) => j.uci !== linha.jogadas[i]?.uci)).filter((n) => n > 0);
  return Math.min(linha.jogadas.length, SEM_COMPARAR, ...comum);
}

/** Depois de quantas meias-jogadas é que a posição já só é desta variante. */
function fronteira(linha: Linha, abertura: Pick<Abertura, 'linhas'>): number {
  const total = linha.jogadas.length;
  if (abertura.linhas.every((l) => l.variante === linha.variante)) return comecoComum(linha, abertura.linhas);
  const deOutras = new Set(abertura.linhas.filter((l) => l.variante !== linha.variante).flatMap(posicoes));
  const n = posicoes(linha).findIndex((chave) => !deOutras.has(chave)) + 1;
  // Há linhas que passam sempre por posições de outras variantes.
  return n || total;
}

/** Quantas jogadas estão feitas quando cais na armadilha, ou quando fazes o erro que a linha castiga. Null se não houver. */
function ondeErras(linha: Linha): number | null {
  if (linha.queda) return linha.queda.n;
  if (!castigaOsTeusErros(linha.variante) && !eSurpresa(linha)) return null;
  const erro = efeitosDe(linha).findIndex((e, i) => linha.jogadas[i]!.cor !== linha.cor && e !== undefined && eErro(e));
  return erro >= 0 ? erro : null;
}

/** A última posição em que ainda não caíste nem erraste: a seguir joga o bot, e depois és tu a escolher. */
function antesDoErro(linha: Linha, n: number): number {
  const erro = ondeErras(linha);
  if (erro !== null) return erro - 1;
  // Se as contas não veem nenhum erro, é a jogada tua que leva a esta variante.
  return castigaOsTeusErros(linha.variante) ? linha.jogadas.slice(0, n).findLastIndex(({ cor }) => cor !== linha.cor) - 1 : n;
}

/** "Já na variante": quantas meias-jogadas da linha já vêm feitas. */
export function comecoNaVariante(linha: Linha, abertura: Pick<Abertura, 'linhas'>): number {
  const { jogadas, cor } = linha;
  const porFazer = (n: number) => jogadas.slice(n).filter((j) => j.cor === cor).length;
  const marca = fronteira(linha, abertura);
  let n = Math.max(0, Math.min(marca, antesDoErro(linha, marca)));
  while (n > 0 && porFazer(n) < DO_BOT_POR_FAZER) n--;
  return n;
}

/** O jogo com as primeiras `n` jogadas da linha já feitas. */
export function jogoDaLinha({ jogadas }: Pick<Linha, 'jogadas'>, n: number): Jogo {
  const jogo = new Jogo();
  for (const { uci } of jogadas.slice(0, n)) jogo.jogarUci(uci);
  return jogo;
}

// ---------- O que o bot joga ----------

/** Segue a linha escolhida. Se saíres dela, procura outra da mesma abertura que passe pela mesma posição. */
export class BotDaAbertura {
  #linhas: readonly Linha[];
  #escolhida: Linha;
  #atual: Linha;
  #aleatorio: Aleatorio;

  constructor({ linhas }: Pick<Abertura, 'linhas'>, escolhida: Linha, aleatorio: Aleatorio = Math.random) {
    this.#linhas = linhas;
    this.#escolhida = this.#atual = escolhida;
    this.#aleatorio = aleatorio;
  }

  /** A jogada da abertura nesta posição, em UCI. Null se nenhuma linha dela passar aqui. */
  jogada(chave: string): string | null {
    const [linha] = [this.#escolhida, this.#atual].filter((l) => aqui(l, chave));
    if (!linha && !this.#mudar(chave)) return null;
    return aqui(linha ?? this.#atual, chave)!.uci;
  }

  /** A linha em que ia nesta posição. No fim, é a que se diz. */
  linhaEm(chave: string): Linha {
    const passa = (l: Linha) => l.final === chave || l.jogadas.some((j) => j.chave === chave);
    const passam = this.#linhas.filter(passa);
    return (
      [this.#escolhida, this.#atual].find(passa) ?? passam.find((l) => l.variante === this.#escolhida.variante) ?? passam[0] ?? this.#escolhida
    );
  }

  /** Primeiro as da mesma variante; depois, as que têm uma armadilha à tua espera; só no fim as outras. */
  #mudar(chave: string): boolean {
    const passam = this.#linhas.filter((l) => aqui(l, chave));
    const daVariante = passam.filter((l) => l.variante === this.#escolhida.variante);
    const comArmadilha = passam.filter((l) => l.queda && l.jogadas.findIndex((j) => j.chave === chave) < l.queda.n);
    const servem = [daVariante, comArmadilha, passam].find((lista) => lista.length > 0);
    if (!servem) return false;
    this.#atual = servem[Math.floor(this.#aleatorio() * servem.length)]!;
    return true;
  }
}

/** A jogada do bot nesta posição da linha, se ela passar por cá. */
const aqui = ({ jogadas, cor }: Linha, chave: string): JogadaDaLinha | undefined => jogadas.find((j) => j.chave === chave && j.cor === cor);

// ---------- Mostrar antes de jogar ----------

/**
 * O desenho da variante. Se o nome dela não disser onde começa, mostra só o que já vem feito: a linha toda dizia-te o que
 * o bot vai jogar, e podia ser uma armadilha.
 */
export function retratoSemFim(abertura: Pick<Abertura, 'linhas'>, variante: Variante): Retrato {
  const retrato = retratoDaVariante(variante);
  if (!retrato.exemplo) return retrato;
  const linha = variante.linhas.find((l) => !eSurpresa(l)) ?? variante.linhas[0]!;
  const n = Math.max(1, comecoNaVariante(linha, abertura));
  return { posicao: posicoes(linha)[n - 1]!, sans: linha.jogadas.slice(0, n).map((j) => j.san), exemplo: true };
}

// ---------- Sorteios ----------

const nivelAte = (linhas: readonly Linha[], nivel: Nivel): Linha[] => linhas.filter((l) => (l.nivel ?? 0) <= nivel);

const umDe = <T>(lista: readonly T[], aleatorio: Aleatorio): T | undefined => lista[Math.floor(aleatorio() * lista.length)];

/** Primeiro sai a variante e só depois a linha: senão, saíam quase sempre as variantes com mais linhas. */
function sortear(linhas: readonly Linha[], aleatorio: Aleatorio): Linha | undefined {
  const variante = umDe([...new Set(linhas.map((l) => l.variante))], aleatorio);
  return umDe(linhas.filter((l) => l.variante === variante), aleatorio);
}

/** Até ao nível do bot. Se a abertura só tiver linhas acima dele, valem todas. */
export function sortearLinha({ linhas }: Pick<Abertura, 'linhas'>, nivel: Nivel, aleatorio: Aleatorio = Math.random): Linha {
  return sortear(nivelAte(linhas, nivel), aleatorio) ?? sortear(linhas, aleatorio)!;
}

/** Uma linha de outra variante. Se só houver uma, outra linha dela. Null se não houver mais nenhuma. */
export function outraVariante({ linhas }: Pick<Abertura, 'linhas'>, atual: Linha, nivel: Nivel, aleatorio: Aleatorio = Math.random): Linha | null {
  const deOutras = linhas.filter((l) => l.variante !== atual.variante);
  const restantes = deOutras.length > 0 ? deOutras : linhas.filter((l) => l !== atual);
  return restantes.length > 0 ? sortearLinha({ linhas: restantes }, nivel, aleatorio) : null;
}

/** "Surpreende-me": primeiro sai a abertura, para as que têm mais linhas não saírem sempre. */
export function surpresa(aberturas: readonly Abertura[], nivel: Nivel, atual?: Linha, aleatorio: Aleatorio = Math.random): { abertura: Abertura; linha: Linha } | null {
  const comLinhas = aberturas
    .map((abertura) => ({ abertura, linhas: nivelAte(abertura.linhas, nivel).filter((l) => l !== atual) }))
    .filter(({ linhas }) => linhas.length > 0);
  const saiu = umDe(comLinhas, aleatorio);
  return saiu ? { abertura: saiu.abertura, linha: sortear(saiu.linhas, aleatorio)! } : null;
}

// ---------- "Desde a primeira jogada" ----------

/** O que escolheste: uma linha, uma variante ou, sem nada, qualquer uma da abertura. */
export interface Alvo {
  abertura: Abertura;
  variante?: string | undefined;
  linha?: Linha | undefined;
}

/**
 * As posições que só esta abertura tem, do lado dela. Uma importada pode ser quase igual a uma da app: as duas não se
 * comparam, e na importada conta o começo que as linhas dela têm em comum.
 */
export function posicoesProprias(abertura: Abertura, todas: readonly Abertura[]): ReadonlySet<string> {
  if (abertura.importada !== undefined) return new Set(abertura.linhas.flatMap((l) => posicoes(l).slice(Math.max(1, comecoComum(l, abertura.linhas)) - 1)));
  const outras = todas.filter((a) => a.nome !== abertura.nome && a.importada === undefined && ladoDoBot(a) === ladoDoBot(abertura));
  const delas = new Set(outras.flatMap((a) => a.linhas).flatMap(posicoes));
  return new Set(abertura.linhas.flatMap(posicoes).filter((chave) => !delas.has(chave)));
}

/** Nestes grupos, o que as junta é o que lá se passa, e não uma posição. */
const semPosicao = ({ variante, queda }: Linha): boolean => variante === ARMADILHAS || queda !== undefined || castigaOsTeusErros(variante);

/** Vê se as tuas jogadas ainda deixam o bot chegar ao que escolheste. */
export class Caminho {
  #linhas: readonly Linha[];
  /** Todas as posições por onde passa o que escolheste. */
  #delas: ReadonlySet<string>;
  /** Aqui já lá chegaram: daí para a frente, sair é contigo. */
  #chegadas = new Set<string>();
  /** Aqui já se vê a variante, mas ainda se pode ir parar a outra. */
  #quase = new Set<string>();
  /** As posições das outras variantes da abertura. */
  #outras: ReadonlySet<string>;
  /** O que o bot joga em cada posição da abertura, seja qual for a linha. */
  #doBot = new Map<string, Set<string>>();

  /** `todas` serve para saber quando é que já se está nesta abertura e não noutra. */
  constructor({ abertura, variante, linha }: Alvo, todas: readonly Abertura[]) {
    const daVariante = variante === undefined ? abertura.linhas : abertura.linhas.filter((l) => l.variante === variante);
    this.#linhas = linha ? [linha] : daVariante;
    this.#delas = new Set(this.#linhas.flatMap(posicoes));
    const deOutras = variante === undefined ? [] : abertura.linhas.filter((l) => l.variante !== variante && !semPosicao(l));
    this.#outras = new Set(deOutras.flatMap(posicoes));
    for (const l of abertura.linhas) {
      for (const j of l.jogadas) if (j.cor === l.cor) this.#doBot.set(j.chave, (this.#doBot.get(j.chave) ?? new Set()).add(j.uci));
    }
    const proprias = posicoesProprias(abertura, todas);
    for (const l of this.#linhas) {
      const dela = posicoes(l);
      // Quem fez a linha até ao fim já lá esteve, mesmo que ela não tenha uma posição só sua.
      this.#chegadas.add(l.final);
      const propria = dela.findIndex((chave) => proprias.has(chave));
      const daAbertura = propria < 0 ? [] : dela.slice(propria);
      let chegou: string[];
      if (variante === undefined) chegou = dela.filter((chave) => proprias.has(chave));
      // Cair na armadilha, ou errar, é contigo. Avisar aí dizia-te onde ela está.
      else if (semPosicao(l)) chegou = dela.slice(antesDoErro(l, fronteira(l, abertura)));
      else {
        chegou = daAbertura.filter((chave) => !this.#outras.has(chave));
        const { n, certo } = ondeSeVe(variante, l);
        const jaSeVe = n > 0 ? dela.slice(n - 1).filter((chave) => daAbertura.includes(chave)) : [];
        for (const chave of jaSeVe) (certo ? this.#chegadas : this.#quase).add(chave);
      }
      for (const chave of chegou) this.#chegadas.add(chave);
    }
  }

  /** Se a tua última jogada tiver fechado o caminho, diz o que servia, sem contar com os erros. Null se estiver tudo bem. */
  fechado(jogo: Jogo): Lance[] | null {
    const { chaves, historico } = jogo;
    const minha = (i: number) => historico[i]!.cor !== this.#linhas[0]!.cor;
    const ultima = historico.length - 1;
    if (ultima < 0 || !minha(ultima)) return null;
    for (let i = 0; i <= ultima; i++) {
      if (this.#chegadas.has(chaves[i]!)) return null;
      // Se já tinha fechado antes, já se avisou.
      if (minha(i) && this.#aberto(jogo, i + 1) === (i === ultima)) return null;
    }
    const depois = chaves[ultima + 1]!;
    if (chaves.some((c) => this.#quase.has(c)) && !this.#outras.has(depois)) return null;
    return this.#serviam(jogo, ultima);
  }

  /** Depois da tua jogada, ainda se chega lá: já lá se está, ou basta a resposta do bot e mais uma jogada tua. */
  #aberto(jogo: Jogo, n: number): boolean {
    const chave = jogo.chaves[n]!;
    if (this.#delas.has(chave)) return true;
    const respostas = [...(this.#doBot.get(chave) ?? [])];
    return respostas.length > 0 && respostas.every((uci) => {
      const adiante = new Jogo(jogo.vista(n).fen);
      adiante.jogarUci(uci);
      return this.#queChegam(adiante).length > 0;
    });
  }

  #serviam(jogo: Jogo, n: number): Lance[] {
    const antes = new Jogo(jogo.vista(n).fen);
    const pontos = DAS_LINHAS.ler(antes.chave)?.pontos;
    return this.#queChegam(antes)
      .filter(({ chave, lance }) => {
        const agora = DAS_LINHAS.ler(chave)?.pontos;
        // Nunca se aconselha um erro, mesmo que seja ele que leva à variante.
        return pontos === undefined || agora === undefined || !['erro', 'erro-grave'].includes(efeitoDe(doLado(pontos, lance.cor), doLado(agora, lance.cor)));
      })
      .map(({ lance }) => lance);
  }

  /** As jogadas que levam a uma posição do que escolheste, pela ordem das linhas. */
  #queChegam(jogo: Jogo): { chave: string; lance: Lance }[] {
    const { seguintes } = jogo;
    return [...this.#delas].flatMap((chave) => {
      const lance = seguintes.get(chave);
      return lance ? [{ chave, lance }] : [];
    });
  }
}

// ---------- Como correu ----------

export interface Percurso {
  /** Quantas meias-jogadas seguiram a abertura. */
  n: number;
  /** Quem jogou outra coisa: só podes ser tu. Null se a linha chegou ao fim, ou se a partida acabou antes. */
  saiu: Lance | null;
  /** A linha acabou, e daí para a frente cada um jogou por si. */
  ateAoFim: boolean;
  /** Quantas jogadas estavam feitas quando tiveste de responder sem a abertura. Null se já não tiveste de jogar. */
  momento: number | null;
}

/** Até onde seguiram a abertura. Null se nenhuma das jogadas dela chegou a aparecer. */
export function percursoContra(jogo: Jogo, abertura: Abertura): Percurso | null {
  const cor = ladoDoBot(abertura);
  const saida = saidaDoRepertorio(jogo, cor, new Map([[abertura.nome, new Repertorio(abertura.linhas)]]));
  if (!saida) return null;
  const { n, lance, esperadas } = saida;
  const feitas = jogo.historico;
  // Se for a vez do bot, a tua resposta é a seguir à dele.
  const minhaVez = [n, n + 1].find((i) => (i % 2 === 0) !== (cor === 'brancas'))!;
  const jogaste = feitas[minhaVez] !== undefined;
  return { n, saiu: lance && lance.cor !== cor ? lance : null, ateAoFim: esperadas.length === 0, momento: jogaste ? minhaVez : null };
}

export interface ArmadilhaVista {
  linha: Linha;
  /** A jogada com que se cai. */
  san: string;
  /** Quantas jogadas estavam feitas quando ela apareceu. */
  n: number;
  caiste: boolean;
}

/** As armadilhas desta abertura por onde passaste. `desde` são as jogadas que já vinham feitas. */
export function armadilhasVistas(jogo: Jogo, { linhas }: Pick<Abertura, 'linhas'>, desde = 0): ArmadilhaVista[] {
  const { chaves, historico } = jogo;
  const vistas = linhas.flatMap((linha) => {
    const erro = eSurpresa(linha) ? ondeErras(linha) : null;
    if (erro === null) return [];
    const { chave, uci, san } = linha.jogadas[erro]!;
    const n = chaves.indexOf(chave, desde);
    const jogaste = historico[n];
    return n < 0 || !jogaste ? [] : [{ linha, san, n, caiste: jogaste.uci === uci }];
  });
  // Duas linhas podem partir da mesma posição: se caíste numa, é essa que interessa.
  const caiu = vistas.filter((v) => v.caiste);
  return caiu.length > 0 ? caiu : [...new Map(vistas.map((v) => [v.n, v])).values()];
}

/** Uma linha tua que ensina o que jogar nesta posição. */
export const linhaParaTreinar = (chave: string, cor: Cor, minhas: readonly Linha[]): Linha | undefined =>
  minhas.find((l) => l.cor === cor && l.jogadas.some((j) => j.chave === chave && j.cor === cor));

// ---------- As que mais te aparecem ----------

/** Depois de tantas meias-jogadas já se sabe que abertura era. */
const PARA_RECONHECER = 16;
/** Ao fim de tantas seguidas sem nenhuma abertura da app, já não volta a aparecer: fazer as outras só gastava tempo. */
const SEM_ABERTURA = 4;

/** Uma jogada dele só, como 1.d4 d5, ainda dá para muita coisa. */
const JOGADAS_DELE = 2;

/** Refazer as jogadas de cem partidas demora no telemóvel: só se faz uma vez para cada uma. */
const jaPassadas = new Map<string, readonly string[]>();

/** As posições por onde a partida passou enquanto se parecia com alguma abertura da app. */
function comecoDaPartida(lances: string, conhecidas: ReadonlySet<string>): readonly string[] {
  const qual = `${conhecidas.size} ${lances}`;
  const feitas = jaPassadas.get(qual);
  if (feitas) return feitas;
  const jogo = new Jogo();
  let semNenhuma = 0;
  for (const uci of lancesDe({ lances }).slice(0, PARA_RECONHECER)) {
    if (!jogo.jogarUci(uci)) break;
    semNenhuma = conhecidas.has(jogo.chave) ? 0 : semNenhuma + 1;
    if (semNenhuma === SEM_ABERTURA) break;
  }
  jaPassadas.set(qual, jogo.posicoes);
  return jogo.posicoes;
}

/**
 * As aberturas que os teus adversários jogaram, da mais comum para a mais rara. Uma partida só conta se houver uma única
 * abertura que tenha acompanhado mais longe as jogadas dele.
 */
export function asQueTeAparecem(partidas: readonly Pick<PartidaGuardada, 'cor' | 'lances'>[], aberturas: readonly Abertura[]): { abertura: Abertura; vezes: number }[] {
  const porLado = (cor: Cor) => {
    const delas = aberturas.filter((a) => ladoDoBot(a) === cor).map((abertura) => ({ abertura, dela: new Set(abertura.linhas.flatMap(posicoes)) }));
    return { delas, todas: new Set(delas.flatMap(({ dela }) => [...dela])) };
  };
  const deles = { brancas: porLado('brancas'), pretas: porLado('pretas') };
  const vezes = new Map<Abertura, number>();
  for (const { cor, lances } of partidas) {
    const { delas, todas } = deles[outroLado(cor)];
    // Só as posições a que ele chegou: as tuas jogadas não dizem que abertura ele joga.
    const chegou = comecoDaPartida(lances, todas).filter((_, i) => (i % 2 === 0) === (cor === 'pretas'));
    const longe = delas.map(({ abertura, dela }) => ({ abertura, n: chegou.findLastIndex((c) => dela.has(c)) + 1 }));
    const maior = Math.max(JOGADAS_DELE, ...longe.map(({ n }) => n));
    const [unica, ...outras] = longe.filter(({ n }) => n === maior);
    if (unica && outras.length === 0) vezes.set(unica.abertura, (vezes.get(unica.abertura) ?? 0) + 1);
  }
  return [...vezes].map(([abertura, n]) => ({ abertura, vezes: n })).sort((a, b) => b.vezes - a.vezes);
}
