import type { ErroGuardado } from '../progresso/erros.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import type { Linha } from '../repertorio/tipos.ts';
import type { Aleatorio } from '../bot/bot-repertorio.ts';
import { emTreino } from './entrada.ts';

/** Um passo do treino de hoje: uma linha inteira ou a posição de um erro teu. */
export type PassoDeHoje =
  | { tipo: 'rever' | 'nova' | 'outra-vez'; linha: Linha }
  | { tipo: 'erro'; erro: ErroGuardado };

/**
 * Quantos passos de cada tipo. Uma linha leva mais ou menos um minuto, uma nova quase dois e um
 * erro três quartos: tudo junto dá cerca de 10 minutos.
 */
const MINUTOS = { rever: 1, nova: 2, 'outra-vez': 1, erro: 0.75 } as const;
const LINHAS_A_REVER = 5;
const ERROS = 4;
/** Com muito para rever, só entra uma linha nova. */
const NOVAS = 2;
/** Abaixo disto ainda há pouco para fazer: as linhas novas repetem-se no fim. */
const POUCOS_PASSOS = 6;

type OQuePrecisa = Pick<Progresso, 'estado' | 'registo' | 'errosPorRever'>;

/** Escolhe o treino de hoje. Vazio só se não houver linhas nenhumas. */
export function treinoDeHoje(
  aberturas: readonly Abertura[],
  progresso: OQuePrecisa,
  aleatorio: Aleatorio = Math.random,
): PassoDeHoje[] {
  const rever = linhasARever(aberturas, progresso, aleatorio);
  const novas = linhasNovas(aberturas, progresso).slice(0, rever.length === LINHAS_A_REVER ? 1 : NOVAS);
  const erros = progresso.errosPorRever().slice(0, ERROS);
  const poucos = rever.length + novas.length + erros.length < POUCOS_PASSOS;

  // Primeiro o que já viste, para aquecer. As novas ficam a meio, ainda com a cabeça fresca.
  const meio = Math.ceil(rever.length / 2);
  return [
    ...rever.slice(0, meio).map((linha) => ({ tipo: 'rever' as const, linha })),
    ...novas.map((linha) => ({ tipo: 'nova' as const, linha })),
    ...rever.slice(meio).map((linha) => ({ tipo: 'rever' as const, linha })),
    ...erros.map((erro) => ({ tipo: 'erro' as const, erro })),
    ...(poucos ? novas.map((linha) => ({ tipo: 'outra-vez' as const, linha })) : []),
  ];
}

/** As que ainda não sabes, a começar pelas mais difíceis. Se não chegarem, relembra as que já sabes. */
function linhasARever(aberturas: readonly Abertura[], progresso: OQuePrecisa, aleatorio: Aleatorio): Linha[] {
  const todas = aberturas.flatMap((a) => a.linhas);
  const noEstado = (estado: string) =>
    todas
      .filter((l) => progresso.estado(l.id) === estado)
      // Entre linhas igualmente difíceis decide a sorte, para não saírem sempre as mesmas.
      .map((linha) => ({ linha, peso: progresso.registo(linha.id).dificuldade + aleatorio() * 0.3 }))
      .sort((a, b) => b.peso - a.peso)
      .map(({ linha }) => linha);
  return [...noEstado('a-treinar'), ...noEstado('sabida')].slice(0, LINHAS_A_REVER);
}

/** As próximas por estrear, uma de cada abertura. A abertura onde viste menos linhas vai à frente. */
function linhasNovas(aberturas: readonly Abertura[], progresso: OQuePrecisa): Linha[] {
  const porAbertura = aberturas
    .map(({ linhas }) => {
      const eNova = (l: Linha) => progresso.estado(l.id) === 'nova';
      return {
        vistas: linhas.filter((l) => !eNova(l)).length / linhas.length,
        novas: emTreino(linhas, progresso).filter(eNova).sort(principaisPrimeiro),
      };
    })
    .sort((a, b) => a.vistas - b.vistas);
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
  Math.round(passos.reduce((soma, { tipo }) => soma + MINUTOS[tipo], 0));

/** "5 para rever, 1 linha nova e 4 erros teus". */
export function descreverHoje(passos: readonly PassoDeHoje[]): string {
  const quantos = (tipo: PassoDeHoje['tipo']) => passos.filter((p) => p.tipo === tipo).length;
  const [rever, novas, erros] = [quantos('rever'), quantos('nova'), quantos('erro')];
  const partes = [
    rever > 0 && `${rever} para rever`,
    novas > 0 && `${novas} ${novas === 1 ? 'linha nova' : 'linhas novas'}`,
    erros > 0 && `${erros} ${erros === 1 ? 'erro teu' : 'erros teus'}`,
  ].filter((p) => p !== false);
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}` : (partes[0] ?? '');
}

/** O dia no relógio do aparelho, ex.: "2026-12-23". */
export function diaDeHoje(agora = new Date()): string {
  const doisDigitos = (n: number) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`;
}

/** O treino de um dia, e até onde já foste. Se saíres a meio, continuas no mesmo passo. */
export class SessaoDeHoje {
  readonly dia: string;
  readonly passos: readonly PassoDeHoje[];
  feitos = 0;
  /** As que já sabias antes de começar, para no fim só contar as que aprendeste agora. */
  #sabidasAntes: Set<string>;
  #aprendidosAntes: number;
  #progresso: Pick<Progresso, 'estado' | 'errosGuardados'>;

  constructor(
    passos: readonly PassoDeHoje[],
    progresso: Pick<Progresso, 'estado' | 'errosGuardados'>,
    dia = diaDeHoje(),
  ) {
    this.dia = dia;
    this.passos = passos;
    this.#progresso = progresso;
    this.#sabidasAntes = new Set(this.#linhas.filter((l) => progresso.estado(l.id) === 'sabida').map((l) => l.id));
    this.#aprendidosAntes = progresso.errosGuardados.aprendidos;
  }

  get #linhas(): Linha[] {
    return this.passos.flatMap((p) => (p.tipo === 'erro' || p.tipo === 'outra-vez' ? [] : [p.linha]));
  }

  get atual(): PassoDeHoje | undefined {
    return this.passos[this.feitos];
  }

  get acabou(): boolean {
    return this.feitos >= this.passos.length;
  }

  /** O que conseguiste, para mostrar no fim. */
  get resultado(): { linhas: number; sabidas: number; erros: number; aprendidos: number } {
    const linhas = this.#linhas;
    const sabida = (l: Linha) => !this.#sabidasAntes.has(l.id) && this.#progresso.estado(l.id) === 'sabida';
    return {
      linhas: linhas.length,
      sabidas: linhas.filter(sabida).length,
      erros: this.passos.filter((p) => p.tipo === 'erro').length,
      aprendidos: Math.max(0, this.#progresso.errosGuardados.aprendidos - this.#aprendidosAntes),
    };
  }
}
