import type { Armazem } from '../progresso/progresso.ts';
import { eObjeto } from '../progresso/dados.ts';
import { RESULTADOS, type PartidaGuardada } from './partida-guardada.ts';

/** As tuas últimas partidas, só neste aparelho. Ficam à parte do progresso e não vão no ficheiro exportado. */
const CHAVE = 'treino-de-aberturas.partidas';
const VERSAO = 1;
export const MAX_PARTIDAS = 100;

interface Dados {
  /** O teu nome no Chess.com. */
  nome: string;
  /** Da mais nova para a mais antiga. */
  partidas: PartidaGuardada[];
}

export class MinhasPartidas {
  #armazem: Armazem;
  #dados: Dados;

  constructor(armazem: Armazem) {
    this.#armazem = armazem;
    this.#dados = ler(armazem);
  }

  get nome(): string {
    return this.#dados.nome;
  }

  get todas(): readonly PartidaGuardada[] {
    return this.#dados.partidas;
  }

  achar(id: string | undefined): PartidaGuardada | undefined {
    return this.#dados.partidas.find((p) => p.id === id);
  }

  chamar(nome: string): void {
    this.#mudar(() => ({ nome }));
  }

  /** Junta as que ainda não tens. Devolve quantas entraram, ou null se não houver espaço. */
  juntar(novas: readonly PartidaGuardada[]): number | null {
    let quantas = 0;
    const coube = this.#mudar(({ partidas: antes }) => {
      const conhecidas = new Set(antes.map((p) => p.id));
      const entram = [...new Map(novas.map((p) => [p.id, p])).values()].filter((p) => !conhecidas.has(p.id));
      const partidas = [...entram, ...antes].sort((a, b) => b.quando - a.quando).slice(0, MAX_PARTIDAS);
      quantas = entram.filter((p) => partidas.includes(p)).length;
      return { partidas };
    });
    return coube ? quantas : null;
  }

  /** A análise e até onde já reviste. */
  atualizar(id: string, novo: Pick<PartidaGuardada, 'analise' | 'erros' | 'vistos'>): void {
    this.#mudar(({ partidas }) => ({ partidas: partidas.map((p) => (p.id === id ? { ...p, ...novo } : p)) }));
  }

  /** Esquece o nome e as partidas. Os erros que já guardaste ficam. */
  esquecer(): void {
    this.#mudar(() => ({ nome: '', partidas: [] }));
  }

  /** Relê primeiro, para não apagar o que outra janela aberta tenha gravado. */
  #mudar(mudanca: (dados: Dados) => Partial<Dados>): boolean {
    const atuais = ler(this.#armazem);
    const novos = { ...atuais, ...mudanca(atuais) };
    try {
      this.#armazem.gravar(CHAVE, JSON.stringify({ versao: VERSAO, ...novos }));
      this.#dados = novos;
      return true;
    } catch {
      return false; // Sem espaço: fica como estava.
    }
  }
}

/** Uma partida estragada sai sem levar as outras. */
function ler(armazem: Armazem): Dados {
  try {
    const bruto: unknown = JSON.parse(armazem.ler(CHAVE) ?? '{}');
    if (!eObjeto(bruto)) return { nome: '', partidas: [] };
    const { nome, partidas } = bruto;
    return {
      nome: typeof nome === 'string' ? nome.slice(0, 50) : '',
      partidas: Array.isArray(partidas) ? partidas.filter(eUmaPartida).slice(0, MAX_PARTIDAS) : [],
    };
  } catch {
    return { nome: '', partidas: [] };
  }
}

const LANCES = /^([a-h][1-8]){2}[nbrq]?( ([a-h][1-8]){2}[nbrq]?)*$/;

function eUmaPartida(p: unknown): p is PartidaGuardada {
  if (!eObjeto(p)) return false;
  const { id, quando, cor, resultado, lances, analise } = p;
  if (analise !== undefined && !eUmaAnalise(analise, lances)) delete p['analise'];
  else if (eObjeto(analise) && !saoSequencias(analise['sequencias'])) delete analise['sequencias'];
  for (const conta of ['erros', 'vistos']) if (p[conta] !== undefined && !Number.isInteger(p[conta])) delete p[conta];
  return (
    typeof id === 'string' &&
    Number.isFinite(quando) &&
    (cor === 'brancas' || cor === 'pretas') &&
    RESULTADOS.some((r) => r === resultado) &&
    typeof lances === 'string' &&
    LANCES.test(lances)
  );
}

const saoSequencias = (s: unknown): boolean =>
  s === undefined || (eObjeto(s) && Object.values(s).every((v) => typeof v === 'string' && LANCES.test(v)));

/** Tem de haver contas para todas as posições: uma a mais do que as jogadas. */
function eUmaAnalise(analise: unknown, lances: unknown): boolean {
  if (!eObjeto(analise) || typeof lances !== 'string') return false;
  const { pontos, melhores } = analise;
  const quantas = lances.split(' ').length + 1;
  return (
    Array.isArray(pontos) &&
    pontos.length === quantas &&
    pontos.every((n) => Number.isFinite(n)) &&
    typeof melhores === 'string' &&
    melhores.split(' ').length === quantas
  );
}
