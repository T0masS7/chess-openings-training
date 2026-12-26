import { acertarElo, eloDoNivelAntigo, nivelAntigoDoElo } from '../bot/niveis.ts';
import type { Nivel } from '../niveis/niveis.ts';
import { jogadasNoId } from '../repertorio/tipos.ts';
import {
  atrasada,
  DEGRAU_SABIDA,
  primeiraMarcacao,
  quantasPorDia,
  remarcar,
  repartir,
  vence,
  type Marcacao,
} from './calendario.ts';
import {
  dadosVazios,
  escreverDados,
  estaCompleto,
  gravadoComOsNiveis,
  gravadoPelaVersao6,
  lerDados,
  type Dados,
  type Importada,
  type RegistoDaLinha,
} from './dados.ts';
import { juntarAMeio, tirarAMeio, tirarTodasAMeio } from './a-meio.ts';
import { anotar, anotarFalhas, type Diario } from './diario.ts';
import { aprendido, daquiA, errosPorRever, juntarErro, juntarSemPerder, responderAoErro, type ErroGuardado, type ErroNovo } from './erros.ts';
import { escreverEspelho, juntarEspelho } from './espelho.ts';
import type { Recorde } from './recordes.ts';
import { puzzlesPorRever, responderAoPuzzle, type DadosDosPuzzles, type PuzzleFalhado, type PuzzleFeito } from './puzzles.ts';

/** Onde se guarda o texto: o localStorage na app, memória nos testes. */
export interface Armazem {
  ler(chave: string): string | null;
  gravar(chave: string, texto: string): void;
}

/** O que aconteceu numa passagem por uma linha. */
export interface Passagem {
  erros: number;
  comAjuda: boolean;
  /** Jogaste uma jogada boa que não era a da linha. */
  foraDaLinha?: boolean;
  completa: boolean;
  /** Quantas jogadas tinha a linha que treinaste. Sem isto, foi a linha toda. */
  ate?: number;
}

export type EstadoDaLinha = 'nova' | 'a-treinar' | 'sabida';

const CHAVE = 'treino-de-aberturas';
const CHAVE_ESTRAGADO = `${CHAVE}.estragado`;
/** O que as versões antigas não conhecem, à parte (ver espelho.ts). */
const CHAVE_DO_ESPELHO = `${CHAVE}.espelho-4`;
/** Os espelhos das versões 6.2, 6.1 e 6.0. Ficam noutras chaves, para elas não gravarem por cima do novo. */
const ESPELHOS_ANTIGOS = [`${CHAVE}.espelho-3`, `${CHAVE}.espelho-2`, `${CHAVE}.espelho`];
/** O progresso tal como a versão 5 o deixou, antes de ganhar datas. */
const CHAVE_DA_COPIA = `${CHAVE}.antes-da-6`;
/** Até à versão 5: passagens limpas seguidas para dar uma linha como sabida. */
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
  /** O último espelho gravado. Null até se saber: pode lá estar um de antes de a app abrir. */
  #espelho: string | null = null;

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

  registar(id: string, passagem: Passagem, agora = Date.now()): void {
    // Uma passagem deixada a meio sem erros não diz nada sobre a linha.
    if (!passagem.completa && passagem.erros === 0) return;
    this.#mudar(({ linhas, diario }) => {
      const conhecida = linhas.get(id);
      const antes = conhecida ?? REGISTO_NOVO;
      const comAjuda = passagem.comAjuda || passagem.foraDaLinha === true;
      const resultado = passagem.erros > 0 ? 'errada' : comAjuda ? 'com-ajuda' : 'certa';
      const custo = { errada: 1, 'com-ajuda': 0.5, certa: 0 }[resultado];
      const marcacao = conhecida && marcacaoDe(conhecida, agora);
      // Falhar e repetir logo a seguir não prova que ficou: só volta a contar no dia marcado.
      const contaParaSaber = antes.seguidas > 0 || !marcacao || vence(marcacao, agora);
      if (passagem.completa) anotar(diario, 'linhas', agora);
      linhas.set(id, {
        vezes: antes.vezes + (passagem.completa ? 1 : 0),
        erros: antes.erros + passagem.erros,
        ajudas: antes.ajudas + (passagem.comAjuda ? 1 : 0),
        seguidas: custo === 0 && contaParaSaber ? antes.seguidas + 1 : 0,
        dificuldade: antes.dificuldade * (1 - PESO_DA_ULTIMA) + custo * PESO_DA_ULTIMA,
        ...(marcacao ? remarcar(marcacao, resultado, agora) : primeiraMarcacao(agora)),
        ...comAte(id, Math.max(ateOnde(id, conhecida), passagem.ate ?? (conhecida ? 0 : jogadasNoId(id)))),
      });
    });
  }

  /**
   * Regista o que `terminar` devolver. Se ele tiver de esperar pelo motor, guarda antes o que já se sabe: mesmo que a
   * app feche a seguir, a linha conta. `aMeio` diz se coube no aparelho. Devolve null se já estava registada.
   */
  async registarQuandoAcabar(
    { id, ate }: { id: string; ate: number },
    terminar: (aMeio: (passagem: Passagem) => boolean) => Promise<Passagem | null>,
    quando = Date.now(),
  ): Promise<Passagem | null> {
    let guardada = false;
    const passagem = await terminar((aMeio) => (guardada = juntarAMeio(this.#armazem, { id, quando, passagem: { ...aMeio, ate } })));
    // Já lá não está: outra janela abriu entretanto e contou-a.
    if (!passagem || (guardada && !tirarAMeio(this.#armazem, { id, quando }))) return passagem;
    this.registar(id, { ...passagem, ate }, quando);
    return passagem;
  }

  /** As linhas que acabaste mesmo antes de a app fechar, com o motor a meio. Chama-se ao abrir. */
  recuperarAMeio(): void {
    for (const { id, passagem, quando } of tirarTodasAMeio(this.#armazem)) this.registar(id, passagem, Math.min(quando, Date.now()));
  }

  /**
   * Acabaste de aprender uma linha nova, ou as jogadas que ela ganhou no teu nível. Os enganos pelo
   * caminho não contam. Volta amanhã. `ate` é quantas jogadas tem agora.
   */
  aprender(id: string, agora = Date.now(), ate = jogadasNoId(id)): void {
    this.#mudar(({ linhas, diario }) => {
      anotar(diario, 'linhas', agora);
      const antes = linhas.get(id);
      if (ateOnde(id, antes) >= ate) return;
      const { vezes, ate: _, ...resto }: RegistoDaLinha = antes ?? REGISTO_NOVO;
      linhas.set(id, { ...resto, vezes: vezes + 1, seguidas: 1, ...primeiraMarcacao(agora), ...comAte(id, ate) });
    });
  }

  /** Até que jogada sabes esta linha. 0 se ainda é nova. */
  sabeAte(id: string): number {
    return ateOnde(id, this.#dados.linhas.get(id));
  }

  /** O teu nível de Elo nas aberturas. Null enquanto não o escolheres. */
  get nivelDasLinhas(): Nivel | null {
    return this.#dados.nivelDasLinhas ?? null;
  }

  /** As linhas que já treinaste continuam ativas, mesmo acima do teu nível? */
  get manterTreinadas(): boolean {
    return this.#dados.manterTreinadas;
  }

  escolherNivel(nivel: Nivel, manter: boolean): void {
    this.#mudar((dados) => {
      dados.nivelDasLinhas = nivel;
      dados.manterTreinadas = manter;
    });
  }

  /** Quando é que a linha volta. Null se ainda é nova. */
  marcacao(id: string, agora = Date.now()): Marcacao | null {
    const registo = this.#dados.linhas.get(id);
    return registo ? marcacaoDe(registo, agora) : null;
  }

  /** Está na altura de a rever? */
  vence(id: string, agora = Date.now()): boolean {
    const marcacao = this.marcacao(id, agora);
    return marcacao !== null && vence(marcacao, agora);
  }

  /** Já devia ter aparecido ontem ou antes? */
  atrasada(id: string, agora = Date.now()): boolean {
    const marcacao = this.marcacao(id, agora);
    return marcacao !== null && atrasada(marcacao, agora);
  }

  /**
   * Dá uma data às linhas que ainda não têm: as que vêm da versão 5 e as de um ficheiro antigo.
   * Primeiro as que ainda não sabias; as sabidas repartem-se pelas semanas seguintes.
   */
  espalhar(cabemPorDia: number, agora = Date.now()): void {
    const semData = [...this.#dados.linhas].filter(([, r]) => r.volta === undefined).map(([id]) => id);
    if (semData.length > 0) this.#repartir(semData, cabemPorDia, agora);
  }

  /** Reparte de novo as atrasadas destas linhas, para uma abertura que volta não vir toda de uma vez. */
  retomar(ids: readonly string[], cabemPorDia: number, agora = Date.now()): void {
    const paradas = ids.filter((id) => this.atrasada(id, agora));
    if (paradas.length > cabemPorDia) this.#repartir(paradas, cabemPorDia, agora);
  }

  #repartir(ids: readonly string[], cabemPorDia: number, agora: number): void {
    this.#mudar(({ linhas }) => {
      const quais = new Set(ids);
      const marcadas = [...linhas].flatMap(([id, r]) => (quais.has(id) || r.volta === undefined ? [] : [r.volta]));
      const datas = repartir(ids.length, marcadas, quantasPorDia(ids.length, cabemPorDia), agora);
      ids
        .flatMap((id) => {
          const registo = linhas.get(id);
          return registo ? [{ id, registo, sabida: estadoDe(registo) === 'sabida' ? 1 : 0 }] : [];
        })
        .sort((a, b) => a.sabida - b.sabida || b.registo.dificuldade - a.registo.dificuldade)
        .forEach(({ id, registo }, i) => {
          linhas.set(id, { ...registo, degrau: marcacaoDe(registo, agora).degrau, volta: datas[i]! });
        });
    });
  }

  /** Guarda o progresso como a versão 5 o deixou. Só uma vez, e só se houver o que guardar. */
  guardarCopiaDaVersao5(): void {
    try {
      const texto = this.#armazem.ler(CHAVE);
      if (texto === null || gravadoPelaVersao6(texto) || this.#dados.linhas.size === 0) return;
      if (this.#armazem.ler(CHAVE_DA_COPIA) === null) this.#armazem.gravar(CHAVE_DA_COPIA, texto);
    } catch {
      // Sem espaço para a cópia: o progresso em si não muda.
    }
  }

  /** O progresso de antes da versão 6, ou null se não houver. */
  get copiaDaVersao5(): string | null {
    try {
      return this.#armazem.ler(CHAVE_DA_COPIA);
    } catch {
      return null; // O navegador não deixa ler nada: também não há cópia.
    }
  }

  /** O que treinaste em cada dia. */
  get diario(): Diario {
    return this.#dados.diario;
  }

  registo(id: string): RegistoDaLinha {
    return this.#dados.linhas.get(id) ?? REGISTO_NOVO;
  }

  estado(id: string): EstadoDaLinha {
    const registo = this.#dados.linhas.get(id);
    return registo ? estadoDe(registo) : 'nova';
  }

  /** Quantas vezes a linha entra em cada ronda: as difíceis e as de hoje mais, mas nenhuma desaparece. */
  frequencia(id: string, agora = Date.now()): number {
    const { dificuldade } = this.registo(id);
    return (dificuldade < 0.35 ? 1 : dificuldade < 0.65 ? 2 : 3) + (this.vence(id, agora) ? 1 : 0);
  }

  /** Guarda um erro de uma partida contra o bot, para o voltares a ver. */
  guardarErro(erro: ErroNovo, agora = Date.now()): void {
    this.#mudar((dados) => {
      dados.erros = juntarErro(dados.erros, erro, agora);
    });
  }

  /** Os tipos de erro de uma partida acabada de analisar, para o resumo da semana. */
  anotarFalhas(tipos: readonly string[], jogada: number, outraVez = false): void {
    this.#mudar(({ diario }) => anotarFalhas(diario, tipos, jogada, outraVez));
  }

  /** Os erros de uma partida tua, jogada no dia `jogados`. Não tiram o lugar aos que tens por aprender. */
  guardarErros(erros: readonly ErroNovo[], jogados: number, agora = Date.now()): void {
    this.#mudar((dados) => {
      dados.erros = juntarSemPerder(dados.erros, erros, jogados, agora);
    });
  }

  /** Voltaste a uma posição onde tinhas errado. Devolve como o erro ficou. */
  responderAoErro({ fen }: Pick<ErroGuardado, 'fen'>, acertou: boolean, agora = Date.now()): ErroGuardado | null {
    let depois: ErroGuardado | null = null;
    this.#mudar((dados) => {
      const i = dados.erros.findIndex((e) => e.fen === fen);
      if (i < 0) return;
      dados.erros[i] = depois = responderAoErro(dados.erros[i]!, acertou, agora);
      anotar(dados.diario, 'erros', agora);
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
  responderAoPuzzle(puzzle: PuzzleFeito, acertou: boolean, agora = Date.now()): void {
    this.#mudar((dados) => {
      dados.puzzles = responderAoPuzzle(dados.puzzles, puzzle, acertou, agora);
      anotar(dados.diario, 'puzzles', agora, dados.puzzles.nivel);
    });
  }

  /** Os puzzles falhados que já podes voltar a ver hoje. */
  puzzlesPorRever(agora = Date.now()): PuzzleFalhado[] {
    return puzzlesPorRever(this.#dados.puzzles, agora);
  }

  /** O teu melhor resultado num jogo rápido. 0 se ainda não jogaste. */
  recorde(qual: Recorde): number {
    return this.#dados.recordes.get(qual) ?? 0;
  }

  /** Devolve verdadeiro se for o melhor até agora. */
  baterRecorde(qual: Recorde, pontos: number): boolean {
    if (pontos <= this.recorde(qual)) return false;
    this.#mudar(({ recordes }) => void recordes.set(qual, pontos));
    return true;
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
      if (texto === null) return seNaoHouver;
      const dados = lerDados(texto);
      if (!estaCompleto(texto)) {
        const espelhos = [CHAVE_DO_ESPELHO, ...ESPELHOS_ANTIGOS].map((chave) => this.#armazem.ler(chave));
        juntarEspelho(dados, espelhos.find((espelho) => espelho !== null) ?? null, gravadoComOsNiveis(texto));
      }
      return dados;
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
    const texto = escreverDados(this.#dados);
    this.#gravarEspelho(escreverEspelho(this.#dados));
    try {
      this.#armazem.gravar(CHAVE, texto);
      this.#gravou = true;
    } catch {
      this.#gravou = this.#gravarSemEspelho(texto);
      if (!this.#gravou) {
        this.aviso = 'O navegador não deixou guardar o progresso. Exporta-o antes de fechares a app.';
      }
    }
  }

  #gravarEspelho(texto: string): void {
    if (texto === this.#espelho) return;
    try {
      const antigos = this.#espelho === null ? ESPELHOS_ANTIGOS.filter((chave) => this.#armazem.ler(chave)) : [];
      for (const chave of antigos) this.#armazem.gravar(chave, '');
      this.#armazem.gravar(CHAVE_DO_ESPELHO, texto);
      this.#espelho = texto;
    } catch {
      // É só uma segurança a mais. O progresso está noutro sítio.
    }
  }

  /** Com pouco espaço, o progresso vale mais do que a cópia das datas. */
  #gravarSemEspelho(texto: string): boolean {
    if (this.#espelho === '') return false;
    this.#gravarEspelho('');
    try {
      this.#armazem.gravar(CHAVE, texto);
      return true;
    } catch {
      return false;
    }
  }
}

/** Sem datas (versão 5 e anteriores), vale a regra antiga. */
const estadoDe = ({ degrau, seguidas }: RegistoDaLinha): EstadoDaLinha => {
  const sabida = degrau === undefined ? seguidas >= SEGUIDAS_PARA_SABER : degrau >= DEGRAU_SABIDA && seguidas > 0;
  return sabida ? 'sabida' : 'a-treinar';
};

/** Sem `ate`, sabes tudo o que o id diz: é o que valia antes de as linhas crescerem contigo. */
const ateOnde = (id: string, registo: RegistoDaLinha | undefined): number =>
  registo ? (registo.ate ?? jogadasNoId(id)) : 0;

const comAte = (id: string, ate: number): Pick<RegistoDaLinha, 'ate'> => (ate === jogadasNoId(id) ? {} : { ate });

/** Uma linha sem data está na altura de rever. O degrau vem do que já sabias dela. */
const marcacaoDe = (registo: RegistoDaLinha, agora: number): Marcacao => ({
  degrau: registo.degrau ?? (estadoDe(registo) === 'sabida' ? DEGRAU_SABIDA : 0),
  volta: registo.volta ?? daquiA(0, agora),
});

export const armazemDoNavegador: Armazem = {
  ler: (chave) => localStorage.getItem(chave),
  gravar: (chave, texto) => localStorage.setItem(chave, texto),
};
