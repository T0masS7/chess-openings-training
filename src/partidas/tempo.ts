import type { PartidaGuardada } from './partida-guardada.ts';

/** "Tempo para pensar": quanto tempo gastaste nos teus erros, pelo relógio que vem no PGN do Chess.com. */

/** Abaixo disto, em segundos, não deu para olhar para o tabuleiro todo. */
const A_PRESSA = 5;
/** Nas partidas mais curtas, conta-se por parte do tempo: 5 segundos em 10 minutos são 2,5 em 5. */
const TEMPO_DE_REFERENCIA = 600;
/** Com menos do que esta parte do tempo no relógio, já não havia muito para gastar. */
const POUCO_TEMPO = 0.1;
/** Com menos erros do que isto, não se tira nenhuma conclusão. */
const ERROS_PARA_FALAR = 2;

type ComRelogio = Pick<PartidaGuardada, 'relogio' | 'ritmo'>;

/** Quantos segundos se gastaram em cada meia-jogada, e quantos faltavam antes dela. Null se a partida não tiver relógio. */
export function temposDe({ relogio, ritmo }: ComRelogio): { gastou: number; tinha: number }[] | null {
  if (!relogio || !ritmo) return null;
  const [base, extra = 0] = ritmo.split('+').map(Number) as [number, number?];
  return relogio.map((ficou, i) => {
    const tinha = i < 2 ? base * 10 : relogio[i - 2]!;
    return { gastou: Math.max(0, tinha + extra * 10 - ficou) / 10, tinha: tinha / 10 };
  });
}

export interface TempoNosErros {
  erros: number;
  /** Feitos depressa, com tempo de sobra no relógio. */
  aPressa: number;
  /** Feitos com o tempo quase a acabar. */
  semTempo: number;
  /** Abaixo de quantos segundos conta como à pressa, nesta partida. */
  limite: number;
  /** Quantos segundos pensaste, em média, em cada erro. */
  media: number;
}

/** `erros` são as meias-jogadas (a começar em 1) em que erraste. Null se não der para dizer nada. */
export function tempoNosErros(partida: ComRelogio, erros: readonly number[]): TempoNosErros | null {
  const tempos = temposDe(partida);
  if (!tempos || erros.length < ERROS_PARA_FALAR) return null;
  const base = Number(partida.ritmo!.split('+')[0]);
  const limite = Math.max(2, Math.min(A_PRESSA, (A_PRESSA * base) / TEMPO_DE_REFERENCIA));
  const deles = erros.map((n) => tempos[n - 1]!);
  const semTempo = deles.filter((t) => t.tinha < base * POUCO_TEMPO);
  return {
    erros: erros.length,
    aPressa: deles.filter((t) => t.gastou < limite && !semTempo.includes(t)).length,
    semTempo: semTempo.length,
    limite,
    media: deles.reduce((soma, t) => soma + t.gastou, 0) / deles.length,
  };
}

/** O mesmo, numa frase e num conselho. */
export function dizerOTempo({ erros, aPressa, semTempo, limite, media }: TempoNosErros): { frase: string; conselho: string } {
  const segundos = limite.toLocaleString('pt-PT', { maximumFractionDigits: 1 });
  if (aPressa * 2 >= erros) {
    return {
      frase: `Jogaste ${aPressa} dos teus ${erros} erros em menos de ${segundos} segundos, e ainda tinhas tempo.`,
      conselho: 'Antes de jogares, vê o que ele pode comer.',
    };
  }
  if (semTempo * 2 >= erros) {
    return {
      frase: `Fizeste ${semTempo} dos teus ${erros} erros com o tempo quase a acabar.`,
      conselho: 'Joga mais depressa no começo, enquanto conheces as jogadas.',
    };
  }
  return {
    frase: `Não foi por pressa: nos teus ${erros} erros pensaste, em média, ${Math.round(media)} segundos.`,
    conselho: 'Aqui faltou ver a ameaça, e não o tempo.',
  };
}
