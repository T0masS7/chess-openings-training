import type { Armazem } from '../progresso/progresso.ts';
import { eObjeto } from '../progresso/dados.ts';
import { RESULTADOS, RITMO, type PartidaGuardada } from './partida-guardada.ts';

/** As tuas últimas partidas, só neste aparelho. Ficam à parte do progresso e não vão no ficheiro exportado. */
const CHAVE = 'treino-de-aberturas.partidas';
const VERSAO = 1;
export const MAX_PARTIDAS = 100;
/** As partidas contra o bot têm lista própria, para não entrarem em "O que te jogam". */
const CONTRA_O_BOT = { chave: `${CHAVE}-bot`, maximo: 20 };

interface Dados {
  /** O teu nome no Chess.com. */
  nome: string;
  /** Da mais nova para a mais antiga. */
  partidas: PartidaGuardada[];
}

export class MinhasPartidas {
  #armazem: Armazem;
  #chave: string;
  #maximo: number;
  #dados: Dados;

  constructor(armazem: Armazem, { chave, maximo } = { chave: CHAVE, maximo: MAX_PARTIDAS }) {
    this.#armazem = armazem;
    this.#chave = chave;
    this.#maximo = maximo;
    this.#dados = this.#ler();
  }

  static contraOBot(armazem: Armazem): MinhasPartidas {
    return new MinhasPartidas(armazem, CONTRA_O_BOT);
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

  /**
   * Junta as que ainda não tens. Devolve quantas entraram, ou null se não houver espaço. As que já tens só
   * ganham o relógio, se lhes faltar: a análise não se perde.
   */
  juntar(novas: readonly PartidaGuardada[]): number | null {
    let quantas = 0;
    const coube = this.#mudar(({ partidas: antes }) => {
      const conhecidas = new Set(antes.map((p) => p.id));
      const entram = [...new Map(novas.map((p) => [p.id, p])).values()].filter((p) => !conhecidas.has(p.id));
      const relogios = new Map(novas.map((p) => [p.id, comRelogio(p)]));
      const jaCa = antes.map((p) => (p.relogio ? p : { ...p, ...relogios.get(p.id) }));
      const partidas = [...entram, ...jaCa].sort((a, b) => b.quando - a.quando).slice(0, this.#maximo);
      quantas = entram.filter((p) => partidas.includes(p)).length;
      return { partidas };
    });
    return coube ? quantas : null;
  }

  /** Põe esta no lugar da que tem o mesmo id, ou junta-a se ainda não houver nenhuma. Falso se não houver espaço. */
  substituir(nova: PartidaGuardada): boolean {
    return this.#mudar(({ partidas }) => ({
      partidas: [nova, ...partidas.filter((p) => p.id !== nova.id)].sort((a, b) => b.quando - a.quando).slice(0, this.#maximo),
    }));
  }

  /** A análise e até onde já reviste. */
  atualizar(id: string, novo: Pick<PartidaGuardada, 'analise' | 'erros' | 'vistos' | 'resolvidos' | 'oportunidades'>): void {
    this.#mudar(({ partidas }) => ({ partidas: partidas.map((p) => (p.id === id ? { ...p, ...novo } : p)) }));
  }

  /** Esquece o nome e as partidas. Os erros que já guardaste ficam. */
  esquecer(): void {
    this.#mudar(() => ({ nome: '', partidas: [] }));
  }

  /** Relê primeiro, para não apagar o que outra janela aberta tenha gravado. */
  #mudar(mudanca: (dados: Dados) => Partial<Dados>): boolean {
    const atuais = this.#ler();
    const novos = { ...atuais, ...mudanca(atuais) };
    try {
      this.#armazem.gravar(this.#chave, JSON.stringify({ versao: VERSAO, ...novos }));
      this.#dados = novos;
      return true;
    } catch {
      return false; // Sem espaço: fica como estava.
    }
  }

  /** Uma partida estragada sai sem levar as outras. */
  #ler(): Dados {
    try {
      const bruto: unknown = JSON.parse(this.#armazem.ler(this.#chave) ?? '{}');
      if (!eObjeto(bruto)) return { nome: '', partidas: [] };
      const { nome, partidas } = bruto;
      return {
        nome: typeof nome === 'string' ? nome.slice(0, 50) : '',
        partidas: Array.isArray(partidas) ? partidas.filter(eUmaPartida).slice(0, this.#maximo) : [],
      };
    } catch {
      return { nome: '', partidas: [] };
    }
  }
}

const comRelogio = ({ relogio, ritmo }: PartidaGuardada): Pick<PartidaGuardada, 'relogio' | 'ritmo'> => ({
  ...(relogio && { relogio }),
  ...(ritmo && { ritmo }),
});

const LANCES = /^([a-h][1-8]){2}[nbrq]?( ([a-h][1-8]){2}[nbrq]?)*$/;

function eUmaPartida(p: unknown): p is PartidaGuardada {
  if (!eObjeto(p)) return false;
  const { id, quando, cor, resultado, lances, analise } = p;
  if (analise !== undefined && !eUmaAnalise(analise, lances)) delete p['analise'];
  else if (eObjeto(analise) && !saoSequencias(analise['sequencias'])) delete analise['sequencias'];
  for (const conta of ['erros', 'vistos', 'oportunidades', 'desde']) if (p[conta] !== undefined && !eUmaConta(p[conta])) delete p[conta];
  if (p['resolvidos'] !== undefined && !(Array.isArray(p['resolvidos']) && p['resolvidos'].every(eUmaConta) && p['resolvidos'].length === p['vistos'])) delete p['resolvidos'];
  if (p['relogio'] !== undefined && !eUmRelogio(p['relogio'], lances)) delete p['relogio'];
  if (p['ritmo'] !== undefined && !(typeof p['ritmo'] === 'string' && RITMO.test(p['ritmo']))) delete p['ritmo'];
  if (p['site'] !== undefined && p['site'] !== 'lichess') delete p['site'];
  if (p['comAjuda'] !== undefined && p['comAjuda'] !== true) delete p['comAjuda'];
  return (
    typeof id === 'string' &&
    Number.isFinite(quando) &&
    (cor === 'brancas' || cor === 'pretas') &&
    RESULTADOS.some((r) => r === resultado) &&
    typeof lances === 'string' &&
    LANCES.test(lances)
  );
}

const eUmaConta = (n: unknown): boolean => Number.isInteger(n) && (n as number) >= 0;

/** Um tempo por cada jogada. */
const eUmRelogio = (tempos: unknown, lances: unknown): boolean =>
  Array.isArray(tempos) && typeof lances === 'string' && tempos.length === lances.split(' ').length && tempos.every(eUmaConta);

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
