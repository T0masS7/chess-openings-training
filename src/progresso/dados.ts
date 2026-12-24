import { acertarElo } from '../bot/niveis.ts';
import { lerNivel, type Nivel } from '../niveis/niveis.ts';
import type { Cor } from '../regras/jogo.ts';
import { lerMarcacao, type Marcacao } from './calendario.ts';
import { escreverDiario, lerDiario, type Diario } from './diario.ts';
import { MAX_ERROS, type ErroGuardado } from './erros.ts';
import { escreverPuzzles, lerPuzzles, semPuzzles, type DadosDosPuzzles } from './puzzles.ts';
import { lerRecordes, type Recordes } from './recordes.ts';

/** Formato do que fica guardado e do ficheiro exportado. */

export const VERSAO = 1;
const APP = 'treino-de-aberturas';
const MAX_LINHAS = 5000;
const MAX_IMPORTADAS = 50;
const MAX_ESCOLHAS = 200;
const MAX_JOGADAS = 600;

export interface RegistoDaLinha extends Partial<Marcacao> {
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
  /** Até que jogada a aprendeste. Sem isto, sabe-la até onde o id diz (ver jogadasNoId). */
  ate?: number;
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
  /** Os erros das tuas partidas. */
  erros: ErroGuardado[];
  /** As aberturas que ligaste (true) ou desligaste (false) à mão. */
  escolhas: Map<string, boolean>;
  puzzles: DadosDosPuzzles;
  /** O que treinaste em cada dia. */
  diario: Diario;
  /** O nível de Elo que escolheste para as aberturas. Falta enquanto não o escolheres. */
  nivelDasLinhas?: Nivel;
  /** Manter ativas as linhas que já treinaste, mesmo que sejam de um nível acima do teu. */
  manterTreinadas: boolean;
  /** Os teus melhores resultados nos jogos rápidos. */
  recordes: Recordes;
}

export const dadosVazios = (): Dados => ({
  nivel: 1,
  importadas: [],
  linhas: new Map(),
  erros: [],
  escolhas: new Map(),
  puzzles: semPuzzles(),
  diario: new Map(),
  manterTreinadas: false,
  recordes: new Map(),
});

export function escreverDados(dados: Dados): string {
  const { nivel, elo, importadas, linhas, erros, escolhas, puzzles, diario } = dados;
  const { nivelDasLinhas, manterTreinadas, recordes } = dados;
  // O que veio depois da versão 3 só entra se existir: um ficheiro antigo volta a sair igual.
  return JSON.stringify(
    {
      app: APP,
      versao: VERSAO,
      nivel,
      elo,
      linhas: Object.fromEntries(linhas),
      importadas,
      ...(erros.length > 0 && { errosDasPartidas: erros }),
      ...(escolhas.size > 0 && { aberturasLigadas: Object.fromEntries(escolhas) }),
      ...(puzzles.feitos > 0 && { puzzles: escreverPuzzles(puzzles) }),
      ...(diario.size > 0 && { dias: escreverDiario(diario) }),
      ...(nivelDasLinhas && { nivelDasLinhas }),
      ...(manterTreinadas && { manterTreinadas }),
      ...(recordes.size > 0 && { recordes: Object.fromEntries(recordes) }),
      // Uma versão antiga deita fora o que não conhece: sem esta marca, sabe-se que ela gravou por cima.
      ...(temNovidades(dados) && { gravadoPela: ESTA_VERSAO }),
    },
    null,
    1,
  );
}

/** Há alguma coisa que só a versão 6 conhece? */
export const temNovidades = ({ linhas, puzzles, diario, nivelDasLinhas, recordes, erros }: Dados): boolean =>
  nivelDasLinhas !== undefined ||
  recordes.size > 0 ||
  diario.size > 0 ||
  erros.some((e) => e.oportunidade) ||
  puzzles.temas.size > 0 ||
  [...linhas.values()].some((r) => r.volta !== undefined);

/** A primeira versão que conhece tudo o que hoje se guarda. Muda quando houver um campo novo. */
const ESTA_VERSAO = 7;
const gravadoPela = (texto: string): number => Number(/"gravadoPela": ?([\d.]+)/.exec(texto)?.[1] ?? 0);

/** Quem gravou este texto conhecia as datas das linhas? */
export const gravadoPelaVersao6 = (texto: string): boolean => gravadoPela(texto) >= 6;
/** Quem gravou este texto sabia até que jogada aprendeste cada linha? Começou na 6.1, com os níveis. */
export const gravadoComOsNiveis = (texto: string): boolean => gravadoPela(texto) >= 6.1;
/** Quem gravou este texto conhecia tudo, ou deitou fora alguma coisa? */
export const estaCompleto = (texto: string): boolean => gravadoPela(texto) >= ESTA_VERSAO;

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
    erros: lerErros(bruto['errosDasPartidas'] ?? []),
    escolhas: lerEscolhas(bruto['aberturasLigadas'] ?? {}),
    puzzles: lerPuzzles(bruto['puzzles']),
    diario: lerDiario(bruto['dias']),
    ...lerNivelDasLinhas(bruto),
    recordes: lerRecordes(bruto['recordes']),
  };
}

/** Só confirma o aspeto dos textos: ver as regras em centenas de posições demorava no telemóvel. */
const FEN = /^[pnbrqkPNBRQK1-8/]{15,71} [wb] [KQkq-]{1,4} (-|[a-h][36]) \d{1,3} \d{1,4}$/;
const UCI = /^([a-h][1-8]){2}[nbrq]?$/;

/** Um erro estragado fica de fora: é um extra e não pode pôr em risco o progresso das linhas. */
function lerErros(bruto: unknown): ErroGuardado[] {
  if (!Array.isArray(bruto)) return [];
  return bruto.slice(0, MAX_ERROS).flatMap((e: unknown) => {
    if (!eObjeto(e)) return [];
    const { fen, jogada, seguidos, volta, oportunidade } = e;
    if (typeof fen !== 'string' || !FEN.test(fen)) return [];
    if (typeof jogada !== 'string' || !UCI.test(jogada)) return [];
    if (!Number.isInteger(seguidos) || !Number.isFinite(volta)) return [];
    const resto = { seguidos: seguidos as number, volta: volta as number };
    return [{ fen, jogada, ...resto, ...(oportunidade === true && { oportunidade }) }];
  });
}

/** Também é um extra: o que não se perceber volta a estar como de origem. */
function lerEscolhas(bruto: unknown): Map<string, boolean> {
  if (!eObjeto(bruto)) return new Map();
  const certas = Object.entries(bruto).filter((e): e is [string, boolean] => typeof e[1] === 'boolean');
  return new Map(certas.slice(0, MAX_ESCOLHAS));
}

/** O nível e a escolha de manter as treinadas. O que estiver estragado conta como por escolher. */
export function lerNivelDasLinhas(bruto: Record<string, unknown>): Pick<Dados, 'nivelDasLinhas' | 'manterTreinadas'> {
  const nivelDasLinhas = lerNivel(bruto['nivelDasLinhas']);
  return { ...(nivelDasLinhas && { nivelDasLinhas }), manterTreinadas: bruto['manterTreinadas'] === true };
}

/** Até que jogada uma linha foi aprendida. Vazio se não vier ou estiver estragado. */
export const lerAte = (bruto: unknown): Pick<RegistoDaLinha, 'ate'> =>
  Number.isInteger(bruto) && (bruto as number) > 0 && (bruto as number) <= MAX_JOGADAS ? { ate: bruto as number } : {};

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
    // Uma data estragada não pode deitar fora o resto: fica sem data e volta a ser marcada.
    ...lerMarcacao(bruto['degrau'], bruto['volta']),
    ...lerAte(bruto['ate']),
  };
}

function numero(valor: unknown, campo: string, maximo = 1e6): number {
  if (typeof valor !== 'number' || !(valor >= 0 && valor <= maximo)) {
    throw new Error(`O campo "${campo}" tem um valor inválido.`);
  }
  return valor;
}

export const eObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
