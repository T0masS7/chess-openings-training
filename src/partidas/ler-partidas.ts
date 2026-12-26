import { parseComment, parsePgn, type Game, type PgnNodeData } from 'chessops/pgn';
import { Jogo, type Cor } from '../regras/jogo.ts';
import { MAX_PGN } from '../repertorio/pgn.ts';
import { resumoCurto, RITMO, type PartidaGuardada, type Resultado } from './partida-guardada.ts';

/** Menos do que isto não é uma partida: alguém desistiu logo ou perdeu a ligação. */
const MINIMO_DE_JOGADAS = 6;

export interface QuemEs {
  /** O teu nome no site, para se saber de que lado jogaste. */
  nome?: string | undefined;
  /** Se o nome não estiver no PGN, o lado que disseste. */
  cor?: Cor | undefined;
}

export interface PartidasLidas {
  partidas: PartidaGuardada[];
  /** Ainda não acabaram: não se analisa uma partida a decorrer. */
  porAcabar: number;
  /** Outras variantes, partidas curtas demais ou estragadas. */
  ignoradas: number;
  /** Entre outras pessoas: não têm o teu nome. */
  deOutros: number;
}

const DIA = 24 * 60 * 60 * 1000;

/** O PGN não diz de que lado jogaste. */
export class FaltaSaberQuemEs extends Error {}

/** Lê partidas já acabadas de um PGN do Chess.com, do Lichess ou de outro sítio. */
export function lerPartidas(pgn: string, quem: QuemEs): PartidasLidas {
  if (pgn.length > MAX_PGN) throw new Error('O PGN é grande demais (o máximo é 1 MB).');
  const lidas: PartidasLidas = { partidas: [], porAcabar: 0, ignoradas: 0, deOutros: 0 };
  for (const partida of parsePgn(pgn)) {
    const jogadas = [...partida.moves.mainline()];
    const lances = jogadas.map(({ san }) => san);
    if (lances.length === 0) continue;
    const resultado = partida.headers.get('Result') ?? '*';
    if (!(resultado in GANHOU)) {
      lidas.porAcabar++;
      continue;
    }
    const serve = eNormal(partida) && lances.length >= MINIMO_DE_JOGADAS;
    const minha = deQueLado(partida, quem);
    const lida = serve && minha ? lerUma(partida, lances, minha) : null;
    if (lida) Object.assign(lida, lerRelogio(partida, jogadas));
    if (lida) lidas.partidas.push(lida);
    else if (serve && !minha) lidas.deOutros++;
    else lidas.ignoradas++;
  }
  if (lidas.partidas.length === 0 && lidas.deOutros > 0) throw new FaltaSaberQuemEs('Este PGN não diz de que lado jogaste.');
  return lidas;
}

const GANHOU: Record<string, Cor | null> = { '1-0': 'brancas', '0-1': 'pretas', '1/2-1/2': null };

type Pgn = Game<PgnNodeData>;

/** Xadrez normal, a começar na posição inicial. */
const eNormal = ({ headers }: Pgn): boolean =>
  !headers.has('FEN') && ['standard', 'chess', ''].includes((headers.get('Variant') ?? '').toLowerCase());

function deQueLado({ headers }: Pgn, { nome, cor }: QuemEs): Cor | undefined {
  const eu = nome?.trim().toLowerCase();
  const deQuem = (etiqueta: string) => headers.get(etiqueta)?.trim().toLowerCase();
  return eu && deQuem('White') === eu ? 'brancas' : eu && deQuem('Black') === eu ? 'pretas' : cor;
}

function lerUma({ headers }: Pgn, sans: readonly string[], minha: Cor): PartidaGuardada | null {
  const jogo = new Jogo();
  const ucis: string[] = [];
  for (const san of sans) {
    const lance = jogo.jogarSan(san);
    if (!lance) return null;
    ucis.push(lance.uci);
  }
  const lances = ucis.join(' ');
  const quando = lerData(headers);
  const [elo, outro] = minha === 'brancas' ? ['WhiteElo', 'BlackElo'] : ['BlackElo', 'WhiteElo'];
  const [meuElo, eloDele] = [lerElo(headers.get(elo!)), lerElo(headers.get(outro!))];
  return {
    // Só o dia: a hora muda conforme o sítio de onde veio o PGN.
    id: resumoCurto(`${minha} ${Math.floor(quando / DIA)} ${lances}`),
    quando,
    cor: minha,
    resultado: resultadoDe(GANHOU[headers.get('Result')!]!, minha),
    ...(meuElo && { meuElo }),
    ...(eloDele && { eloDele }),
    ...(eDoLichess(headers) && { site: 'lichess' as const }),
    lances,
  };
}

/** O Chess.com e o Lichess escrevem o tempo que falta depois de cada jogada. Ou há de todas, ou não serve. */
function lerRelogio({ headers }: Pgn, jogadas: readonly PgnNodeData[]): Pick<PartidaGuardada, 'relogio' | 'ritmo'> {
  const ritmo = headers.get('TimeControl') ?? '';
  if (!RITMO.test(ritmo)) return {};
  const relogio = jogadas.flatMap(({ comments = [] }) => {
    const falta = comments.map((c) => parseComment(c).clock).find((segundos) => segundos !== undefined);
    return falta === undefined ? [] : [Math.round(falta * 10)];
  });
  return relogio.length === jogadas.length ? { relogio, ritmo } : {};
}

const resultadoDe = (vencedor: Cor | null, minha: Cor): Resultado =>
  vencedor === null ? 'empatei' : vencedor === minha ? 'ganhei' : 'perdi';

/** O Lichess põe a ligação da partida em "Site" ou, nas de um estudo, em "GameURL". */
const eDoLichess = (headers: ReadonlyMap<string, string>): boolean =>
  ['Site', 'GameURL'].some((etiqueta) => /^https?:\/\/lichess\.org\//.test(headers.get(etiqueta) ?? ''));

function lerElo(texto: string | undefined): number | undefined {
  const elo = Number(texto);
  return Number.isInteger(elo) && elo > 0 && elo < 4000 ? elo : undefined;
}

/** O Chess.com diz quando acabou; os outros, pelo menos o dia. As horas são sempre UTC. */
function lerData(headers: ReadonlyMap<string, string>): number {
  const dia = (headers.get('EndDate') ?? headers.get('UTCDate') ?? headers.get('Date') ?? '').replaceAll('.', '-');
  const hora = /^\d\d:\d\d:\d\d/.exec(headers.get('EndTime') ?? headers.get('UTCTime') ?? '')?.[0] ?? '12:00:00';
  const quando = Date.parse(`${dia}T${hora}Z`);
  return quando > 0 ? quando : 0;
}
