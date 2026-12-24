import { daquiA } from './erros.ts';

/**
 * Quando é que cada linha volta. Quanto melhor a sabes, mais tempo passa: é isso que faz com que
 * não a esqueças sem teres de a treinar todos os dias.
 */

/** Os dias de espera. Cada vez que acertas no dia marcado, passas ao intervalo seguinte. */
export const INTERVALOS = [1, 3, 7, 14, 30, 60] as const;
const ULTIMO = 5;
/** A partir deste degrau (7 dias), já acertaste em três dias diferentes: a linha está sabida. */
export const DEGRAU_SABIDA = 2;
/** Quanto se recua com um erro: de 30 dias passa a 7, depois de acertares amanhã. */
const RECUO = 3;
/** Uma data mais longe do que isto só pode vir de um relógio trocado. */
const LONGE_DEMAIS = INTERVALOS[ULTIMO] + 1;

export interface Marcacao {
  /** Em que intervalo vai: 0 é o de 1 dia. */
  degrau: number;
  /** A partir de quando volta a aparecer, em milissegundos desde 1970. */
  volta: number;
}

/** Como correu uma passagem, do ponto de vista do calendário. */
export type Resultado = 'certa' | 'com-ajuda' | 'errada';

const marcar = (degrau: number, agora: number): Marcacao => ({ degrau, volta: daquiA(INTERVALOS[degrau]!, agora) });

/** Uma linha acabada de aprender volta logo amanhã. */
export const primeiraMarcacao = (agora: number): Marcacao => marcar(0, agora);

/** Já chegou o dia? Com o relógio trocado, mais vale mostrar a linha do que escondê-la meses. */
export const vence = ({ volta }: Pick<Marcacao, 'volta'>, agora: number): boolean =>
  volta <= agora || volta > daquiA(LONGE_DEMAIS, agora);

/** Já devia ter aparecido ontem ou antes. As de hoje ainda não estão atrasadas. */
export const atrasada = (marcacao: Pick<Marcacao, 'volta'>, agora: number): boolean =>
  vence(marcacao, agora) && marcacao.volta < daquiA(0, agora);

/** Quando volta uma linha depois de a treinares. */
export function remarcar(antes: Marcacao, resultado: Resultado, agora: number): Marcacao {
  if (resultado === 'errada') return { degrau: Math.max(0, antes.degrau - RECUO), volta: daquiA(1, agora) };
  // Treinar antes do dia não faz mal, mas também não prova que te lembravas dela no dia certo.
  if (!vence(antes, agora)) return antes;
  return marcar(resultado === 'certa' ? Math.min(ULTIMO, antes.degrau + 1) : antes.degrau, agora);
}

/**
 * Reparte linhas pelos próximos dias, a começar hoje, sem encher nenhum dia. Conta com as que já
 * lá estão marcadas. Devolve uma data para cada linha, pela ordem em que elas vêm.
 */
export function repartir(quantas: number, marcadas: readonly number[], porDia: number, agora: number): number[] {
  const hoje = daquiA(0, agora);
  const cheios = new Map<number, number>();
  const juntar = (dia: number) => cheios.set(dia, (cheios.get(dia) ?? 0) + 1);
  for (const volta of marcadas) juntar(Math.max(hoje, daquiA(0, volta)));

  const datas: number[] = [];
  for (let [dias, cabem] = [0, porDia]; datas.length < quantas; dias++) {
    const dia = daquiA(dias, agora);
    while ((cheios.get(dia) ?? 0) < cabem && datas.length < quantas) {
      juntar(dia);
      datas.push(dia);
    }
    // Está tudo cheio até ao intervalo maior: volta-se ao princípio, com mais uma por dia.
    if (dias === INTERVALOS[ULTIMO]) [dias, cabem] = [-1, cabem + 1];
  }
  return datas.sort((a, b) => a - b);
}

/** Mesmo com pouco tempo por dia, tudo o que já sabes volta a aparecer dentro deste prazo. */
const DIAS_PARA_ESPALHAR = 42;

/** Quantas linhas pôr em cada dia, para sobrar tempo para linhas novas. */
export const quantasPorDia = (quantas: number, cabemPorDia: number): number =>
  Math.max(1, Math.floor(cabemPorDia * 0.4), Math.ceil(quantas / DIAS_PARA_ESPALHAR));

/** Lê uma marcação guardada. O que estiver estragado conta como se não houvesse data. */
export function lerMarcacao(degrau: unknown, volta: unknown): Marcacao | null {
  if (!Number.isInteger(degrau) || (degrau as number) < 0 || (degrau as number) > ULTIMO) return null;
  if (!Number.isSafeInteger(volta) || (volta as number) < 0) return null;
  return { degrau: degrau as number, volta: volta as number };
}
