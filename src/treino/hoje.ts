import { nomeDoDia } from '../progresso/diario.ts';
import type { ErroGuardado } from '../progresso/erros.ts';
import { cortar } from '../niveis/corte.ts';
import { jaConheces } from '../niveis/vista.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { estadoDaLinha, porAprender } from '../progresso/resumo.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import type { Linha } from '../repertorio/tipos.ts';
import type { Aleatorio } from '../bot/bot-repertorio.ts';
import type { Encontros } from '../partidas/o-que-te-jogam.ts';
import { emTreino } from './entrada.ts';

/** Um passo do treino de hoje: uma linha inteira, a posição de um erro teu ou um puzzle. */
export type PassoDeHoje =
  | { tipo: 'rever'; linha: Linha }
  /**
   * Uma linha nova, ou as jogadas que uma linha ganhou no teu nível. As primeiras `desde` já as conheces.
   * `vezes`: em quantas partidas tuas apareceu.
   */
  | { tipo: 'nova'; linha: Linha; desde: number; vezes?: number }
  /** Um minuto a encontrar as peças que se podem perder. */
  | { tipo: 'perigo' }
  | { tipo: 'erro'; erro: ErroGuardado }
  /** O puzzle só se escolhe na altura, para ser do teu nível nesse momento. */
  | { tipo: 'puzzle'; rever: boolean };
type Nova = Extract<PassoDeHoje, { tipo: 'nova' }>;

/** Quanto tempo podes dar ao treino em cada dia. */
export const DURACOES = [5, 10, 20] as const;
export type Duracao = (typeof DURACOES)[number];
export const DURACAO_DE_ORIGEM: Duracao = 10;

/**
 * Ao teu nível, perde-se mais por deixar peças de graça do que por falta de teoria: as aberturas
 * nunca levam mais do que esta parte do tempo. O resto é tática.
 */
const PARTE_DAS_LINHAS = 0.6;
/** Com muitas atrasadas, primeiro põe-se o calendário em dia. Fica sempre um bocado para tática. */
const PARTE_COM_ATRASO = 0.85;
/** Com mais atrasadas do que isto, não entram linhas novas. */
export const MUITAS_ATRASADAS = 8;
/** Só entra uma segunda linha nova se o calendário estiver quase em dia. */
const POUCAS_ATRASADAS = 3;
/** Mesmo com pouco tempo, as atrasadas saem todas dentro destes dias: o treino estica uns minutos. */
const DIAS_PARA_POR_EM_DIA = 6;
/** Uma linha nova joga-se três vezes: a ver, com ajuda e sozinho. Nas duas primeiras salta-se o que já conheces. */
const VOLTAS_SO_COM_O_NOVO = 2;
/** Um minuto de relógio, mais o tempo de ler as explicações. */
const MINUTOS_DO_PERIGO = 1.25;
const MINUTOS_DE_UM_ERRO = 0.75;
const MINUTOS_DE_UM_PUZZLE = 0.5;
/** Um erro teu por cada 3 minutos, para haver tempo para o resto. */
const MINUTOS_POR_ERRO = 3;
const [MIN_PUZZLES, MAX_PUZZLES] = [2, 30];

/** Uns segundos para começar e mais uns por cada jogada tua. */
const minutosDaLinha = ({ jogadas, cor }: Linha, desde = 0): number =>
  (10 + 6 * jogadas.slice(desde).filter((j) => j.cor === cor).length) / 60;
const minutosDaNova = ({ linha, desde }: Nova): number =>
  minutosDaLinha(linha) + minutosDaLinha(linha, desde) * VOLTAS_SO_COM_O_NOVO;

const minutosDoPasso = (passo: PassoDeHoje): number => {
  if (passo.tipo === 'rever') return minutosDaLinha(passo.linha);
  if (passo.tipo === 'nova') return minutosDaNova(passo);
  return { perigo: MINUTOS_DO_PERIGO, erro: MINUTOS_DE_UM_ERRO, puzzle: MINUTOS_DE_UM_PUZZLE }[passo.tipo];
};

/** Quantas linhas cabem num dia, para repartir as que já sabes pelas próximas semanas. */
export const linhasPorDia = (minutos: number): number => Math.max(1, Math.floor((minutos * PARTE_DAS_LINHAS) / (40 / 60)));

type OQuePrecisa = Pick<
  Progresso,
  'estado' | 'sabeAte' | 'registo' | 'marcacao' | 'vence' | 'atrasada' | 'errosPorRever' | 'puzzlesPorRever'
>;

export interface ComoTreinar {
  minutos?: number;
  agora?: number;
  aleatorio?: Aleatorio;
  /** Em quantas partidas tuas apareceu cada linha: essas aprendem-se primeiro. */
  encontros?: Encontros;
}

/** Escolhe o treino de hoje. */
export function treinoDeHoje(
  aberturas: readonly Abertura[],
  progresso: OQuePrecisa,
  { minutos = DURACAO_DE_ORIGEM, agora = Date.now(), aleatorio = Math.random, encontros = new Map() }: ComoTreinar = {},
): PassoDeHoje[] {
  const { rever, novas } = escolherLinhas(aberturas, progresso, minutos, agora, encontros);
  const linhas: PassoDeHoje[] = [
    ...rever.map((linha) => ({ tipo: 'rever' as const, linha })),
    ...novas,
  ];
  const sobra = minutos - MINUTOS_DO_PERIGO - linhas.reduce((soma, p) => soma + minutosDoPasso(p), 0);

  // Metade do que sobra para os teus erros, e o resto para puzzles.
  const cabem = Math.max(1, Math.min(minutos / MINUTOS_POR_ERRO, sobra / 2 / MINUTOS_DE_UM_ERRO));
  const erros = progresso.errosPorRever(agora).slice(0, Math.floor(cabem));
  const quantos = Math.round((sobra - erros.length * MINUTOS_DE_UM_ERRO) / MINUTOS_DE_UM_PUZZLE);
  const puzzles = Math.min(MAX_PUZZLES, Math.max(MIN_PUZZLES, quantos));
  const falhados = Math.min(progresso.puzzlesPorRever(agora).length, Math.ceil(puzzles / 2));

  // Primeiro o que já viste, para aquecer. As novas ficam a meio, ainda com a cabeça fresca.
  const meio = Math.ceil(rever.length / 2);
  const ordem = [...linhas.slice(0, meio), ...linhas.slice(rever.length), ...linhas.slice(meio, rever.length)];
  return [
    ...ordem,
    { tipo: 'perigo' },
    ...erros.map((erro) => ({ tipo: 'erro' as const, erro })),
    ...baralharPuzzles(puzzles, falhados, aleatorio),
  ];
}

/** Os que falhaste misturam-se com os novos: se viessem todos seguidos, já sabias o que eram. */
function baralharPuzzles(quantos: number, falhados: number, aleatorio: Aleatorio): PassoDeHoje[] {
  return Array.from({ length: quantos }, (_, i) => ({ rever: i < falhados, ordem: aleatorio() }))
    .sort((a, b) => a.ordem - b.ordem)
    .map(({ rever }) => ({ tipo: 'puzzle', rever }));
}

/** Primeiro as que esperam há mais tempo. Uma linha nova tem lugar marcado, se não houver muitas atrasadas. */
function escolherLinhas(
  aberturas: readonly Abertura[],
  progresso: OQuePrecisa,
  minutos: number,
  agora: number,
  encontros: Encontros,
): { rever: Linha[]; novas: Nova[] } {
  const porRever = aberturas
    .flatMap((a) => a.linhas)
    .filter((l) => progresso.vence(l.id, agora))
    .sort((a, b) => {
      const [x, y] = [progresso.marcacao(a.id, agora)!, progresso.marcacao(b.id, agora)!];
      return x.volta - y.volta || progresso.registo(b.id).dificuldade - progresso.registo(a.id).dificuldade;
    });
  const atrasadas = porRever.filter((l) => progresso.atrasada(l.id, agora)).length;
  const [primeira, segunda] = atrasadas > MUITAS_ATRASADAS ? [] : linhasNovas(aberturas, progresso, encontros);

  const novas = primeira ? [primeira] : [];
  const paraLinhas = minutos * (atrasadas > MUITAS_ATRASADAS ? PARTE_COM_ATRASO : PARTE_DAS_LINHAS);
  let sobra = paraLinhas - (primeira ? minutosDaNova(primeira) : 0);
  // Pelo menos uma, mesmo que a linha nova já tenha levado o tempo quase todo.
  const noMinimo = Math.max(1, Math.ceil(atrasadas / DIAS_PARA_POR_EM_DIA));
  const rever: Linha[] = [];
  // Se a que vais aprender for o resto de uma que já sabes, ao aprendê-la jogas a linha toda.
  const candidatas = porRever.filter((l) => l !== primeira?.linha);
  for (const inteira of candidatas) {
    const linha = cortar(inteira, progresso.sabeAte(inteira.id));
    const custo = minutosDaLinha(linha);
    if (rever.length >= noMinimo && sobra < custo / 2) break;
    rever.push(linha);
    sobra -= custo;
  }
  const emDia = rever.length === candidatas.length && atrasadas <= POUCAS_ATRASADAS;
  const repetida = segunda && rever.some((l) => l.id === segunda.linha.id);
  if (segunda && !repetida && emDia && sobra >= minutosDaNova(segunda)) novas.push(segunda);
  return { rever, novas };
}

/** Quantas linhas destas aberturas já deviam ter aparecido. */
export const quantasAtrasadas = (
  aberturas: readonly Abertura[],
  progresso: Pick<Progresso, 'atrasada'>,
  agora = Date.now(),
): number => aberturas.flatMap((a) => a.linhas).filter((l) => progresso.atrasada(l.id, agora)).length;

/**
 * As próximas por aprender, uma de cada abertura. As que já te apareceram nas partidas vão à
 * frente; depois, a abertura onde viste menos linhas.
 */
function linhasNovas(aberturas: readonly Abertura[], progresso: OQuePrecisa, encontros: Encontros): Nova[] {
  const vezesDe = (l: Linha | undefined) => (l && encontros.get(l.id)) ?? 0;
  const porAbertura = aberturas
    .filter(({ linhas }) => linhas.length > 0)
    .map(({ linhas }) => {
      const eNova = (l: Linha) => porAprender(l, progresso);
      const novas = emTreino(linhas, progresso, encontros)
        .filter(eNova)
        .sort((a, b) => vezesDe(b) - vezesDe(a) || principaisPrimeiro(a, b));
      return {
        vistas: linhas.filter((l) => !eNova(l)).length / linhas.length,
        vezes: vezesDe(novas[0]),
        novas: novas.map((linha) => {
          const vezes = vezesDe(linha);
          return { tipo: 'nova' as const, linha, desde: jaConheces(linha, linhas, progresso), ...(vezes && { vezes }) };
        }),
      };
    })
    .sort((a, b) => b.vezes - a.vezes || a.vistas - b.vistas);
  const maior = Math.max(0, ...porAbertura.map(({ novas }) => novas.length));
  return Array.from({ length: maior }, (_, i) => porAbertura.flatMap(({ novas }) => novas.slice(i, i + 1))).flat();
}

/** Sem frequência são as linhas principais: vêm antes. As outras, da mais comum para a mais rara. */
function principaisPrimeiro(a: Linha, b: Linha): number {
  const peso = (l: Linha) => l.frequencia?.percentagem ?? 101;
  return peso(b) - peso(a);
}

/** Uma estimativa, para saberes se tens tempo. */
export const minutosDeHoje = (passos: readonly PassoDeHoje[]): number =>
  Math.round(passos.reduce((soma, passo) => soma + minutosDoPasso(passo), 0));

/** "4 para rever, 1 linha nova, peças em perigo, 3 erros teus e 4 puzzles". */
export function descreverHoje(passos: readonly PassoDeHoje[]): string {
  const quantos = (tipo: PassoDeHoje['tipo']) => passos.filter((p) => p.tipo === tipo).length;
  const [rever, novas, erros, puzzles] = [quantos('rever'), quantos('nova'), quantos('erro'), quantos('puzzle')];
  const partes = [
    rever > 0 && `${rever} para rever`,
    novas > 0 && `${novas} ${novas === 1 ? 'linha nova' : 'linhas novas'}`,
    quantos('perigo') > 0 && 'peças em perigo',
    erros > 0 && `${erros} ${erros === 1 ? 'erro teu' : 'erros teus'}`,
    puzzles > 0 && `${puzzles} ${puzzles === 1 ? 'puzzle' : 'puzzles'}`,
  ].filter((p) => p !== false);
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}` : (partes[0] ?? '');
}

/** O que conseguiste no treino de um dia. */
export interface ResultadoDeHoje {
  linhas: number;
  sabidas: number;
  erros: number;
  aprendidos: number;
  puzzles: number;
  puzzlesCertos: number;
}

type OQueMuda = Pick<Progresso, 'estado' | 'sabeAte' | 'errosGuardados' | 'puzzles'>;

/** O treino de um dia, e até onde já foste. Se saíres a meio, continuas no mesmo passo. */
export class SessaoDeHoje {
  readonly dia: string;
  readonly passos: readonly PassoDeHoje[];
  feitos = 0;
  /** As que já sabias antes de começar, para no fim só contar as que aprendeste agora. */
  #sabidasAntes: Set<string>;
  #aprendidosAntes: number;
  #puzzlesCertosAntes: number;
  #progresso: OQueMuda;

  constructor(
    passos: readonly PassoDeHoje[],
    progresso: OQueMuda,
    dia = nomeDoDia(),
  ) {
    this.dia = dia;
    this.passos = passos;
    this.#progresso = progresso;
    this.#sabidasAntes = new Set(this.#linhas.filter((l) => estadoDaLinha(l, progresso) === 'sabida').map((l) => l.id));
    this.#aprendidosAntes = progresso.errosGuardados.aprendidos;
    this.#puzzlesCertosAntes = progresso.puzzles.certos;
  }

  get #linhas(): Linha[] {
    return this.passos.flatMap((p) => ('linha' in p ? [p.linha] : []));
  }

  get atual(): PassoDeHoje | undefined {
    return this.passos[this.feitos];
  }

  /** Salta os passos que já fizeste antes de sair, mesmo sem teres tocado em "Seguinte". */
  retomar(progresso: Pick<Progresso, 'sabeAte' | 'vence'>): this {
    const feito = (p: PassoDeHoje) =>
      (p.tipo === 'nova' && !porAprender(p.linha, progresso)) || (p.tipo === 'rever' && !progresso.vence(p.linha.id));
    while (this.atual && feito(this.atual)) this.feitos++;
    return this;
  }

  get acabou(): boolean {
    return this.feitos >= this.passos.length;
  }

  /** O que conseguiste, para mostrar no fim. */
  get resultado(): ResultadoDeHoje {
    const linhas = this.#linhas;
    const sabida = (l: Linha) => !this.#sabidasAntes.has(l.id) && estadoDaLinha(l, this.#progresso) === 'sabida';
    const quantos = (tipo: PassoDeHoje['tipo']) => this.passos.filter((p) => p.tipo === tipo).length;
    return {
      linhas: linhas.length,
      sabidas: linhas.filter(sabida).length,
      erros: quantos('erro'),
      aprendidos: Math.max(0, this.#progresso.errosGuardados.aprendidos - this.#aprendidosAntes),
      puzzles: quantos('puzzle'),
      puzzlesCertos: Math.max(0, this.#progresso.puzzles.certos - this.#puzzlesCertosAntes),
    };
  }
}
