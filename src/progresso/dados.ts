import { acertarElo } from '../bot/niveis.ts';
import type { Cor } from '../regras/jogo.ts';

/** Formato do que fica guardado e do ficheiro exportado. */

export const VERSAO = 1;
const APP = 'treino-de-aberturas';
const MAX_LINHAS = 5000;
const MAX_IMPORTADAS = 50;

export interface RegistoDaLinha {
  /** Quantas vezes chegaste ao fim. */
  vezes: number;
  /** Jogadas erradas, somadas de todas as passagens. */
  erros: number;
  /** Passagens em que pediste pista. */
  ajudas: number;
  /** Passagens seguidas sem erros nem pistas. */
  seguidas: number;
  /** De 0 (sabes de cor) a 1 (erras sempre). */
  dificuldade: number;
}

/** Um PGN trazido pelo utilizador. Guarda-se o texto, e as linhas leem-se dele. */
export interface Importada {
  nome: string;
  pgn: string;
  /** Só quando o utilizador escolheu o lado, em vez de usar o do PGN. */
  cor?: Cor;
}

export interface Dados {
  /** O nível do bot até à versão 3, de 1 a 5. Fica para o ficheiro abrir também nessas versões. */
  nivel: number;
  /** Força do bot. Só existe depois de lhe mexeres; antes disso vale o nível antigo. */
  elo?: number;
  importadas: Importada[];
  linhas: Map<string, RegistoDaLinha>;
}

export const dadosVazios = (): Dados => ({ nivel: 1, importadas: [], linhas: new Map() });

export function escreverDados(dados: Dados): string {
  const { nivel, elo, importadas, linhas } = dados;
  return JSON.stringify(
    { app: APP, versao: VERSAO, nivel, elo, linhas: Object.fromEntries(linhas), importadas },
    null,
    1,
  );
}

/** Lê e confirma tudo antes de aceitar. Lança um erro com uma explicação simples. */
export function lerDados(texto: string): Dados {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    throw new Error('O ficheiro não é um JSON válido.');
  }
  if (!eObjeto(bruto) || bruto['app'] !== APP) throw new Error('Este ficheiro não é desta app.');
  if (bruto['versao'] !== VERSAO) throw new Error('Este ficheiro é de outra versão da app.');
  if (!eObjeto(bruto['linhas'])) throw new Error('O ficheiro não tem o progresso das linhas.');

  const entradas = Object.entries(bruto['linhas']);
  if (entradas.length > MAX_LINHAS) throw new Error('O ficheiro tem linhas a mais.');
  const nivel = numero(bruto['nivel'], 'nivel', 5);
  return {
    nivel: Math.max(1, Math.round(nivel)),
    ...(bruto['elo'] !== undefined && { elo: acertarElo(numero(bruto['elo'], 'elo', 4000)) }),
    importadas: lerImportadas(bruto['importadas'] ?? []),
    linhas: new Map(entradas.map(([id, registo]) => [id, lerRegisto(id, registo)])),
  };
}

function lerImportadas(bruto: unknown): Importada[] {
  if (!Array.isArray(bruto) || bruto.length > MAX_IMPORTADAS) {
    throw new Error('As aberturas importadas estão estragadas.');
  }
  return bruto.map((i: unknown) => {
    if (!eObjeto(i) || typeof i['nome'] !== 'string' || typeof i['pgn'] !== 'string') {
      throw new Error('As aberturas importadas estão estragadas.');
    }
    const { nome, pgn, cor } = i;
    return { nome, pgn, ...((cor === 'brancas' || cor === 'pretas') && { cor }) } as Importada;
  });
}

function lerRegisto(id: string, bruto: unknown): RegistoDaLinha {
  if (!eObjeto(bruto)) throw new Error(`O registo de "${id.slice(0, 60)}" está estragado.`);
  return {
    vezes: numero(bruto['vezes'], 'vezes'),
    erros: numero(bruto['erros'], 'erros'),
    ajudas: numero(bruto['ajudas'], 'ajudas'),
    seguidas: numero(bruto['seguidas'], 'seguidas'),
    dificuldade: numero(bruto['dificuldade'], 'dificuldade', 1),
  };
}

function numero(valor: unknown, campo: string, maximo = 1e6): number {
  if (typeof valor !== 'number' || !(valor >= 0 && valor <= maximo)) {
    throw new Error(`O campo "${campo}" tem um valor inválido.`);
  }
  return valor;
}

const eObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
