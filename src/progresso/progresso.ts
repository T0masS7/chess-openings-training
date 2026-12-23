import { acertarElo, eloDoNivelAntigo, nivelAntigoDoElo } from '../bot/niveis.ts';
import {
  dadosVazios,
  escreverDados,
  lerDados,
  type Dados,
  type Importada,
  type RegistoDaLinha,
} from './dados.ts';
import { aprendido, errosPorRever, juntarErro, responderAoErro, type ErroGuardado } from './erros.ts';
import { puzzlesPorRever, responderAoPuzzle, type DadosDosPuzzles, type PuzzleFalhado } from './puzzles.ts';

/** Onde se guarda o texto: o localStorage na app, memória nos testes. */
export interface Armazem {
  ler(chave: string): string | null;
  gravar(chave: string, texto: string): void;
}

/** O que aconteceu numa passagem por uma linha. */
export interface Passagem {
  erros: number;
  comAjuda: boolean;
  completa: boolean;
}

export type EstadoDaLinha = 'nova' | 'a-treinar' | 'sabida';

const CHAVE = 'treino-de-aberturas';
const CHAVE_ESTRAGADO = `${CHAVE}.estragado`;
/** Passagens limpas seguidas para dar uma linha como sabida. */
const SEGUIDAS_PARA_SABER = 2;
/** Quanto pesa a última passagem na dificuldade. */
const PESO_DA_ULTIMA = 0.4;

const REGISTO_NOVO: RegistoDaLinha = { vezes: 0, erros: 0, ajudas: 0, seguidas: 0, dificuldade: 0.5 };

/** O progresso deste aparelho. Grava sozinho a cada mudança. */
export class Progresso {
  /** Preenchido quando algo correu mal ao ler ou gravar, para mostrar no ecrã. */
  aviso: string | null = null;
  #armazem: Armazem;
  #dados: Dados;
  /** Falso se a última gravação falhou: aí, o que está em memória é o mais recente. */
  #gravou = true;

  constructor(armazem: Armazem) {
    this.#armazem = armazem;
    this.#dados = this.#ler();
  }

  /** Força do bot. Quem vem da versão 3 fica com o Elo mais próximo do nível que tinha. */
  get elo(): number {
    return this.#dados.elo ?? eloDoNivelAntigo(this.#dados.nivel);
  }

  set elo(elo: number) {
    this.#mudar((dados) => {
      dados.elo = acertarElo(elo);
      dados.nivel = nivelAntigoDoElo(dados.elo);
    });
  }

  registar(id: string, passagem: Passagem): void {
    // Uma passagem deixada a meio sem erros não diz nada sobre a linha.
    if (!passagem.completa && passagem.erros === 0) return;
    this.#mudar(({ linhas }) => {
      const antes = linhas.get(id) ?? REGISTO_NOVO;
      const custo = passagem.erros > 0 ? 1 : passagem.comAjuda ? 0.5 : 0;
      linhas.set(id, {
        vezes: antes.vezes + (passagem.completa ? 1 : 0),
        erros: antes.erros + passagem.erros,
        ajudas: antes.ajudas + (passagem.comAjuda ? 1 : 0),
        seguidas: custo === 0 ? antes.seguidas + 1 : 0,
        dificuldade: antes.dificuldade * (1 - PESO_DA_ULTIMA) + custo * PESO_DA_ULTIMA,
      });
    });
  }

  registo(id: string): RegistoDaLinha {
    return this.#dados.linhas.get(id) ?? REGISTO_NOVO;
  }

  estado(id: string): EstadoDaLinha {
    if (!this.#dados.linhas.has(id)) return 'nova';
    return this.registo(id).seguidas >= SEGUIDAS_PARA_SABER ? 'sabida' : 'a-treinar';
  }

  /** Quantas vezes a linha entra em cada ronda: as difíceis mais, mas nenhuma desaparece. */
  frequencia(id: string): number {
    const { dificuldade } = this.registo(id);
    return dificuldade < 0.35 ? 1 : dificuldade < 0.65 ? 2 : 3;
  }

  /** Guarda um erro de uma partida contra o bot, para o voltares a ver. */
  guardarErro(erro: Pick<ErroGuardado, 'fen' | 'jogada'>, agora = Date.now()): void {
    this.#mudar((dados) => {
      dados.erros = juntarErro(dados.erros, erro, agora);
    });
  }

  /** Voltaste a uma posição onde tinhas errado. Devolve como o erro ficou. */
  responderAoErro({ fen }: Pick<ErroGuardado, 'fen'>, acertou: boolean, agora = Date.now()): ErroGuardado | null {
    let depois: ErroGuardado | null = null;
    this.#mudar((dados) => {
      const i = dados.erros.findIndex((e) => e.fen === fen);
      if (i >= 0) dados.erros[i] = depois = responderAoErro(dados.erros[i]!, acertou, agora);
    });
    return depois;
  }

  /** Tira um erro da lista, se a posição não servir. */
  esquecerErro({ fen }: Pick<ErroGuardado, 'fen'>): void {
    this.#mudar((dados) => {
      dados.erros = dados.erros.filter((e) => e.fen !== fen);
    });
  }

  /** Os erros que já podes voltar a ver hoje. */
  errosPorRever(agora = Date.now()): ErroGuardado[] {
    return errosPorRever(this.#dados.erros, agora);
  }

  /** Quantos erros já guardaste, e quantos desses aprendeste. */
  get errosGuardados(): { total: number; aprendidos: number } {
    const { erros } = this.#dados;
    return { total: erros.length, aprendidos: erros.filter(aprendido).length };
  }

  /** O teu nível nos puzzles, os que já fizeste e os que falhaste. */
  get puzzles(): Readonly<DadosDosPuzzles> {
    return this.#dados.puzzles;
  }

  /** Só a primeira tentativa de cada puzzle conta. */
  responderAoPuzzle(puzzle: { id: string; rating: number }, acertou: boolean, agora = Date.now()): void {
    this.#mudar((dados) => {
      dados.puzzles = responderAoPuzzle(dados.puzzles, puzzle, acertou, agora);
    });
  }

  /** Os puzzles falhados que já podes voltar a ver hoje. */
  puzzlesPorRever(agora = Date.now()): PuzzleFalhado[] {
    return puzzlesPorRever(this.#dados.puzzles, agora);
  }

  /** As aberturas que ligaste ou desligaste à mão (ver treino/ativas.ts). */
  get escolhas(): ReadonlyMap<string, boolean> {
    return this.#dados.escolhas;
  }

  ligarAbertura(nome: string, ligada: boolean): void {
    this.#mudar(({ escolhas }) => void escolhas.set(nome, ligada));
  }

  get importadas(): readonly Importada[] {
    return this.#dados.importadas;
  }

  /** Junta uma abertura. Se já houver uma com o mesmo nome, troca-a. Devolve false se não couber. */
  guardarImportada(nova: Importada): boolean {
    const antes = this.#dados.importadas;
    this.#mudar((dados) => {
      dados.importadas = [...dados.importadas.filter((i) => i.nome !== nova.nome), nova];
      // Se já tinhas desligado uma com este nome, trazê-la outra vez volta a ligá-la.
      for (const fim of ['', ' (brancas)', ' (pretas)']) dados.escolhas.delete(nova.nome + fim);
    });
    if (this.#gravou) return true;
    // Não coube: volta ao que estava, para o resto do progresso continuar a ser guardado.
    this.#dados.importadas = [...antes];
    this.#gravar();
    if (this.#gravou) this.aviso = null;
    return false;
  }

  apagarImportada(nome: string): void {
    this.#mudar((dados) => {
      dados.importadas = dados.importadas.filter((i) => i.nome !== nome);
    });
  }

  exportar(): string {
    return escreverDados(this.#dados);
  }

  /** Substitui tudo. Se o texto for inválido lança um erro e não mexe em nada. */
  importar(texto: string): void {
    const novos = lerDados(texto);
    this.#dados = novos;
    this.#gravar();
  }

  get linhasTreinadas(): number {
    return this.#dados.linhas.size;
  }

  #mudar(mudanca: (dados: Dados) => void): void {
    // Relê primeiro, para não apagar o que outra janela aberta tenha gravado.
    if (this.#gravou) this.#dados = this.#ler(this.#dados);
    mudanca(this.#dados);
    this.#gravar();
  }

  #ler(seNaoHouver = dadosVazios()): Dados {
    let texto: string | null = null;
    try {
      texto = this.#armazem.ler(CHAVE);
      return texto === null ? seNaoHouver : lerDados(texto);
    } catch {
      this.aviso = 'O progresso guardado estava estragado. Comecei de novo e guardei uma cópia do antigo.';
      try {
        if (texto !== null) this.#armazem.gravar(CHAVE_ESTRAGADO, texto);
      } catch {
        // Sem espaço para a cópia: não há mais nada a fazer.
      }
      return seNaoHouver;
    }
  }

  #gravar(): void {
    try {
      this.#armazem.gravar(CHAVE, escreverDados(this.#dados));
      this.#gravou = true;
    } catch {
      this.#gravou = false;
      this.aviso = 'O navegador não deixou guardar o progresso. Exporta-o antes de fechares a app.';
    }
  }
}

export const armazemDoNavegador: Armazem = {
  ler: (chave) => localStorage.getItem(chave),
  gravar: (chave, texto) => localStorage.setItem(chave, texto),
};
