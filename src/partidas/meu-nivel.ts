import { NIVEL_DE_ORIGEM, type Nivel } from '../niveis/niveis.ts';
import type { Cor } from '../regras/jogo.ts';
import { doLado } from '../vantagem/vantagem.ts';
import { jogoDe } from './analisar.ts';
import type { Analise, PartidaGuardada } from './partida-guardada.ts';
import { medir, MINIMO, nivelJogado, paraChessCom, type Medida, type NivelConhecido, type NivelJogado } from './rating.ts';

/** O teu Elo nesse dia diz mais do que um nível escolhido numa lista de cinco. */
const [INCERTEZA_DO_ELO, INCERTEZA_DO_ESCOLHIDO] = [200, 300];
/** O adversário costuma ser do teu nível, mas o teu Elo diz mais: o dele conta por um quinto. */
const PESO_DO_OUTRO = 0.2;

type ComLinhas = (cor: Cor, chave: string, uci: string) => boolean;

export interface OQueSeSabe {
  /** As partidas que importaste, da mais nova para a mais antiga. */
  importadas: () => readonly PartidaGuardada[];
  /** As partidas contra o bot. */
  contraOBot: () => readonly PartidaGuardada[];
  /** O nível que escolheste nas aberturas, se já escolheste algum. */
  escolhido: () => Nivel | null;
  /** Uma jogada das tuas linhas não diz como jogas sozinho. */
  doRepertorio: ComLinhas;
}

/**
 * O que a app sabe do teu nível, para os resumos: de onde se parte e o que mostram as partidas já analisadas. Usa as
 * contas que já estão guardadas, por isso vale também para as partidas analisadas em versões antigas.
 */
export class MeuNivel {
  #sabe: OQueSeSabe;
  /** O que já se mediu, pelas jogadas e pelas contas: repetir as jogadas de muitas partidas demora. */
  #medidas = new Map<string, Medida | null>();

  constructor(sabe: OQueSeSabe) {
    this.#sabe = sabe;
  }

  /** De onde se parte. O nível do bot só serve se não houver mais nada. */
  conhecido(partida: PartidaGuardada): NivelConhecido {
    const { importadas, escolhido } = this.#sabe;
    const { meuElo, eloDele } = naEscala(partida);
    if (this.#contraPessoas(partida) && (meuElo ?? eloDele)) {
      const valor = meuElo && eloDele ? meuElo + PESO_DO_OUTRO * (eloDele - meuElo) : (meuElo ?? eloDele)!;
      return { valor, incerteza: INCERTEZA_DO_ELO, de: meuElo ? 'partida' : 'adversario' };
    }
    const ultima = importadas().find((p) => p.meuElo);
    if (ultima) return { valor: naEscala(ultima).meuElo!, incerteza: INCERTEZA_DO_ELO, de: 'importadas' };
    const nivel = escolhido();
    if (nivel === null && eloDele) return { valor: eloDele, incerteza: INCERTEZA_DO_ESCOLHIDO, de: 'bot' };
    return { valor: nivel ?? NIVEL_DE_ORIGEM, incerteza: INCERTEZA_DO_ESCOLHIDO, de: 'escolhido' };
  }

  /** O que contou nesta partida. Null se não estiver analisada, ou se tiveste ajuda. */
  medir(partida: PartidaGuardada): Medida | null {
    const { analise, comAjuda, cor, desde, lances } = partida;
    if (!analise || comAjuda) return null;
    const qual = [cor, desde, lances, ...analise.pontos].join(' ');
    let medida = this.#medidas.get(qual);
    if (medida === undefined) this.#medidas.set(qual, (medida = medirPartida(partida, analise, this.#sabe.doRepertorio)));
    return medida;
  }

  /** O teu nível agora, com as últimas partidas da mesma lista. */
  jogado(partida: PartidaGuardada): NivelJogado | null {
    const { importadas, contraOBot } = this.#sabe;
    const lista = this.#contraPessoas(partida) ? importadas() : contraOBot();
    // Sem espaço no aparelho, esta partida ou a análise dela não ficou na lista.
    const comEsta = lista.some(({ id }) => id === partida.id) ? lista.map((p) => (p.id === partida.id ? partida : p)) : [partida, ...lista];
    return nivelJogado(this.#medirVarias(comEsta), this.conhecido(partida));
  }

  /** Só se diz que é contra pessoas se estiver nas importadas: uma contra o bot pode não ter cabido no aparelho. */
  #contraPessoas({ id }: PartidaGuardada): boolean {
    return this.#sabe.importadas().some((p) => p.id === id);
  }

  *#medirVarias(partidas: readonly PartidaGuardada[]): Generator<Medida | null> {
    for (const partida of partidas) yield this.medir(partida);
  }
}

/** As partidas do Lichess trazem o Elo de lá, que é mais alto. */
function naEscala({ meuElo, eloDele, site }: PartidaGuardada): Pick<PartidaGuardada, 'meuElo' | 'eloDele'> {
  const daqui = (elo: number) => (site === 'lichess' ? Math.max(MINIMO, paraChessCom(elo)) : elo);
  return { ...(meuElo && { meuElo: daqui(meuElo) }), ...(eloDele && { eloDele: daqui(eloDele) }) };
}

/** As tuas jogadas que contam: nem as da linha de onde a partida continuou, nem as que são das tuas linhas. */
function medirPartida(partida: PartidaGuardada, { pontos }: Analise, doRepertorio: ComLinhas): Medida | null {
  const { cor, desde = 0 } = partida;
  const { historico, chaves } = jogoDe(partida);
  return medir(
    historico.flatMap((lance, i) => {
      if (lance.cor !== cor || i < desde || doRepertorio(cor, chaves[i]!, lance.uci)) return [];
      return [{ antes: doLado(pontos[i]!, cor), depois: doLado(pontos[i + 1]!, cor) }];
    }),
  );
}
