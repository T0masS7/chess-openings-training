import { errosDe, jogoDe, reporAnalise } from '../partidas/analisar.ts';
import type { Fase } from '../partidas/fases.ts';
import { motivoDoErro } from '../partidas/para-guardar.ts';
import type { Analise, PartidaGuardada } from '../partidas/partida-guardada.ts';
import { resumoDaPartida } from '../partidas/resumo.ts';
import type { TipoDeMotivo } from '../explicar/motivo.ts';
import { nivelDeAntes, ultimosDias, type Diario } from './diario.ts';
import { daquiA } from './erros.ts';

/** O resumo da semana, em três frases: o que melhorou, onde falhas mais e o que treinar. */

export const DIAS_DA_SEMANA = 7;
const DIAS = DIAS_DA_SEMANA;
/** Com menos partidas analisadas do que isto, um número é só acaso. */
export const PARTIDAS_PARA_COMPARAR = 3;
/** Quantas jogadas tuas são precisas numa fase para dizer que falhas mais nela. */
const JOGADAS_NUMA_FASE = 25;
/** Quanto tem de mudar para contar como melhorar. */
const [MENOS_ERROS, MAIS_PRECISAO, MAIS_NIVEL] = [0.85, 3, 15];

/** Para onde leva o conselho. */
export type OndeTreinar = 'hoje' | 'perigo' | 'castigar' | 'puzzles' | 'finais' | 'seguras' | 'partidas';

export interface Semana {
  melhorou: string;
  falhas: string;
  treinar: string;
  onde: OndeTreinar;
}

export interface PedidoDaSemana {
  /** As do Chess.com e as do bot. */
  partidas: readonly PartidaGuardada[];
  diario: Diario;
  /** O teu nível nos puzzles, agora. */
  nivelDosPuzzles: number;
  doRepertorio(cor: PartidaGuardada['cor'], chave: string, uci: string): boolean;
  agora?: number;
  /** Se saíres da página, as contas param. */
  sinal?: AbortSignal;
}

export interface Contas {
  partidas: number;
  graves: number;
  /** Com a partida por decidir: a média das que a têm. Null se nenhuma tiver. */
  precisao: number | null;
  /** Ele errou e tu não aproveitaste. */
  oportunidades: number;
  fases: Record<Fase, { jogadas: number; graves: number }>;
  tipos: Map<string, number>;
}

/** Os motivos já procurados em cada análise, por jogada: ao voltares à página, já estão feitos. */
const jaVistos = new WeakMap<Analise, Map<number, string | undefined>>();

/**
 * Conta pelas partidas guardadas, e não pelo diário: apagar uma partida, voltar a trazê-la e revê-la outra vez
 * contava os erros dela duas vezes. Entre partidas e entre erros, dá a vez ao ecrã: num telemóvel, tudo de seguida
 * prendia-o. Procurar os motivos é o que demora mais, por isso só se faz quando são precisos.
 */
async function contar(
  partidas: readonly PartidaGuardada[],
  { doRepertorio, sinal }: Pick<PedidoDaSemana, 'doRepertorio' | 'sinal'>,
  comTipos: boolean,
): Promise<Contas> {
  const contas: Contas = {
    ...{ partidas: partidas.length, graves: 0, precisao: null, oportunidades: 0, tipos: new Map() },
    fases: { abertura: { jogadas: 0, graves: 0 }, 'meio-jogo': { jogadas: 0, graves: 0 }, final: { jogadas: 0, graves: 0 } },
  };
  const daAVez = async () => {
    await new Promise((seguir) => setTimeout(seguir));
    sinal?.throwIfAborted();
  };
  const precisoes: number[] = [];
  for (const partida of partidas) {
    await daAVez();
    const { cor, desde, analise } = partida;
    const jogo = jogoDe(partida);
    const avaliacoes = reporAnalise(jogo, analise!);
    const teoria = (chave: string, uci: string) => doRepertorio(cor, chave, uci);
    const { jogadas, porDecidir } = resumoDaPartida({ jogo, cor, avaliacoes, doRepertorio: teoria, desde });
    // Com pistas, treinador ou voltar atrás, a precisão não diz como jogas sozinho.
    if (porDecidir.tu !== null && !partida.comAjuda) precisoes.push(porDecidir.tu);
    for (const j of jogadas) {
      if (j.quem === 'ele') continue;
      contas.fases[j.fase].jogadas++;
      if (j.classe === 'oportunidade') contas.oportunidades++;
      if (j.efeito !== 'erro-grave') continue;
      contas.graves++;
      contas.fases[j.fase].graves++;
    }
    const vistos = jaVistos.get(analise!) ?? new Map<number, string | undefined>();
    jaVistos.set(analise!, vistos);
    for (const erro of comTipos ? errosDe(jogo, cor, avaliacoes, teoria, desde) : []) {
      if (!vistos.has(erro.n)) {
        await daAVez();
        vistos.set(erro.n, motivoDoErro(jogo, erro, analise)?.tipo);
      }
      const tipo = vistos.get(erro.n);
      if (tipo) contas.tipos.set(tipo, (contas.tipos.get(tipo) ?? 0) + 1);
    }
  }
  if (precisoes.length > 0) contas.precisao = precisoes.reduce((a, b) => a + b, 0) / precisoes.length;
  return contas;
}

const vezes = (n: number, um: string, varios: string): string => `${n} ${n === 1 ? um : varios}`;
const porPartida = (n: number): string => n.toLocaleString('pt-PT', { maximumFractionDigits: 1 });

export async function resumoDaSemana(pedido: PedidoDaSemana): Promise<Semana> {
  const { partidas, diario, nivelDosPuzzles, agora = Date.now() } = pedido;
  const analisadas = partidas.filter((p) => p.analise && p.quando > 0 && p.quando <= agora);
  const entre = (de: number, ate: number) => analisadas.filter((p) => p.quando >= de && p.quando < ate);
  const [comeco, anterior] = [daquiA(1 - DIAS, agora), daquiA(1 - 2 * DIAS, agora)];
  const desta = entre(comeco, agora + 1);
  const daOutra = entre(anterior, comeco);
  const esta = await contar(desta, pedido, true);
  const antes = await contar(daOutra, pedido, false);
  const comparam = esta.partidas >= PARTIDAS_PARA_COMPARAR && antes.partidas >= PARTIDAS_PARA_COMPARAR;
  return {
    melhorou: oQueMelhorou(comparam ? [antes, esta] : null, diario, nivelDosPuzzles, agora),
    ...ondeFalhas(esta),
  };
}

function oQueMelhorou(contas: [Contas, Contas] | null, diario: Diario, nivel: number, agora: number): string {
  let nasPartidas = '';
  if (contas) {
    const [antes, esta] = contas;
    const [a, b] = [antes, esta].map((c) => c.graves / c.partidas) as [number, number];
    // Se depois de arredondar ficam iguais, não há nada para comparar.
    const mudou = porPartida(a) !== porPartida(b);
    if (mudou && b <= a * MENOS_ERROS) return `Fizeste menos erros graves: ${porPartida(b)} por partida, em vez de ${porPartida(a)}.`;
    if (esta.precisao !== null && antes.precisao !== null && esta.precisao - antes.precisao >= MAIS_PRECISAO) {
      return `A tua precisão subiu de ${Math.round(antes.precisao)} para ${Math.round(esta.precisao)}.`;
    }
    if (a === 0 && b === 0) return 'Continuas sem erros graves nas partidas, como na semana passada.';
    nasPartidas =
      mudou && a <= b * MENOS_ERROS
        ? ` Nas partidas ainda não: fizeste ${porPartida(b)} ${porPartida(b) === '1' ? 'erro grave' : 'erros graves'} por partida, em vez de ${porPartida(a)}.`
        : ' Nas partidas, ficou tudo parecido com a semana passada.';
  }
  const nivelAntes = nivelDeAntes(diario, DIAS, agora);
  if (nivelAntes && nivel - nivelAntes.nivel >= MAIS_NIVEL) {
    return `O teu nível nos puzzles subiu de ${nivelAntes.nivel} para ${nivel}.${nasPartidas}`;
  }
  const dias = ultimosDias(diario, 2 * DIAS, agora);
  const treinou = (lista: typeof dias) => lista.filter((d) => d.linhas + d.puzzles + d.erros > 0).length;
  const linhas = (lista: typeof dias) => lista.reduce((soma, d) => soma + d.linhas, 0);
  const [passada, agoraDias] = [dias.slice(0, DIAS), dias.slice(DIAS)];
  if (linhas(agoraDias) > linhas(passada) && treinou(passada) > 0) {
    return `Treinaste mais: ${vezes(linhas(agoraDias), 'linha', 'linhas')}, em vez de ${linhas(passada)}.${nasPartidas}`;
  }
  const n = treinou(agoraDias);
  return (n === 0 ? 'Esta semana ainda não treinaste.' : `Treinaste em ${vezes(n, 'dia', 'dias')} dos últimos ${DIAS}.`) + nasPartidas;
}

const NOME_DA_FASE: Readonly<Record<Fase, string>> = { abertura: 'na abertura', 'meio-jogo': 'no meio-jogo', final: 'no final' };
/** Tanto pode ter sido contra ti como a teu favor: o que conta é que não viste. */
const NOME_DO_TIPO: Partial<Record<string, string>> = {
  mate: 'um mate',
  'peca-solta': 'uma peça sem defesa',
  garfo: 'um garfo',
  descoberta: 'um ataque à descoberta',
  cravada: 'uma cravada',
  material: 'uma troca de peças',
} satisfies Partial<Record<TipoDeMotivo, string>>;

/** Onde falhas mais e o que treinar. */
export function ondeFalhas({ partidas, fases, tipos, oportunidades }: Contas): Pick<Semana, 'falhas' | 'treinar' | 'onde'> {
  if (partidas < PARTIDAS_PARA_COMPARAR) {
    const tens = partidas === 0 ? 'Não há partidas analisadas nos últimos 7 dias' : `Só há ${vezes(partidas, 'partida analisada', 'partidas analisadas')} nos últimos 7 dias`;
    return {
      falhas: `${tens}: ainda não dá para ver onde falhas mais.`,
      treinar: `Traz as tuas partidas e analisa pelo menos ${PARTIDAS_PARA_COMPARAR}.`,
      onde: 'partidas',
    };
  }
  const comErros = (Object.entries(fases) as [Fase, { jogadas: number; graves: number }][])
    .filter(([, f]) => f.graves > 0)
    .sort(([, a], [, b]) => b.graves / b.jogadas - a.graves / a.jogadas);
  const conhecidos = [...tipos].filter(([tipo]) => NOME_DO_TIPO[tipo]).sort((a, b) => b[1] - a[1]);
  const tipo = conhecidos[0] && conhecidos[0][1] >= 2 ? conhecidos[0] : undefined;
  const quase = tipo ? ` O que mais te escapou foi ${NOME_DO_TIPO[tipo[0]]} (${vezes(tipo[1], 'vez', 'vezes')}).` : '';
  if (!comErros[0]) {
    return { falhas: `Não fizeste erros graves esta semana.${quase}`, treinar: 'Continua com o treino de hoje.', onde: 'hoje' };
  }
  // Com poucas jogadas numa das fases, não se podem comparar as vezes em que falhas: conta-se onde foram os erros.
  const comparam = comErros.every(([, f]) => f.jogadas >= JOGADAS_NUMA_FASE);
  const [mais, segunda] = comErros.toSorted(([, a], [, b]) => b.graves - a.graves);
  const [fase, { jogadas, graves }] = comparam ? comErros[0] : mais!;
  const perdeOportunidades = oportunidades >= partidas;
  if (!comparam && segunda?.[1].graves === graves) {
    const falhas = `Fizeste erros graves em mais do que uma parte da partida: ainda não dá para dizer onde falhas mais.${quase}`;
    return { falhas, ...conselho(undefined, tipo?.[0], perdeOportunidades) };
  }
  const falhas = comparam
    ? `Falhas mais ${NOME_DA_FASE[fase]}: 1 erro grave em cada ${Math.max(1, Math.round(jogadas / graves))} jogadas.${quase}`
    : `Foi ${NOME_DA_FASE[fase]} que fizeste mais erros graves: ${graves} em ${vezes(jogadas, 'jogada', 'jogadas')}.${quase}`;
  return { falhas, ...conselho(fase, tipo?.[0], perdeOportunidades) };
}

function conselho(fase: Fase | undefined, tipo: string | undefined, perdeOportunidades: boolean): Pick<Semana, 'treinar' | 'onde'> {
  if (fase === 'final') return { treinar: 'Treina os mates e finais, até os ganhares sem pensar muito.', onde: 'finais' };
  if (tipo === 'peca-solta' || tipo === 'material') return { treinar: 'Joga "O que está em perigo?" antes das tuas partidas.', onde: 'perigo' };
  if (perdeOportunidades) return { treinar: 'Treina "Castiga o erro": ele erra muitas vezes, e tu não reparas.', onde: 'castigar' };
  if (tipo) return { treinar: 'Faz puzzles: ensinam a ver esses ataques antes de acontecerem.', onde: 'puzzles' };
  if (fase === 'abertura') return { treinar: 'Faz o treino de hoje: é lá que revês as tuas aberturas.', onde: 'hoje' };
  return { treinar: 'Faz "10 jogadas seguras": obriga-te a olhar antes de jogar.', onde: 'seguras' };
}
