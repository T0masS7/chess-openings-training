import type { PartidaGuardada } from '../partidas/partida-guardada.ts';
import { cercaDe, DESTACA_A_MEDIA, FALHA_NA_MEDIA, FALHA_NUMA_PARTIDA, mediaDoRating, PARTIDAS_NA_MEDIA, ratingDaPartida } from '../partidas/rating.ts';
import { el } from './dom.ts';

/**
 * "Jogaste como alguém de cerca de 600". Numa só partida falha muito, por isso o que se destaca é a média das
 * últimas. Se a partida não der para isto, diz porquê.
 */
export function aQueNivel(partida: PartidaGuardada, todas: readonly PartidaGuardada[]): HTMLElement[] {
  const desta = ratingDaPartida(partida);
  const media = mediaDoRating(todas);
  if (desta === null) return [el('p', { className: 'nota' }, `Sem rating nesta partida: ${porqueNao(partida)}.`)];
  const aviso = `É uma estimativa, na escala do Chess.com: numa só partida pode falhar por ${FALHA_NUMA_PARTIDA}.`;
  // Com uma só partida, a média é ela mesma.
  if (!DESTACA_A_MEDIA || !media || media.partidas < 2) {
    return quadro('Jogaste como alguém de', desta, 'É uma só partida.', aviso);
  }
  const naMedia = media.partidas < PARTIDAS_NA_MEDIA ? aviso : `É uma estimativa, na escala do Chess.com. A média pode falhar por ${FALHA_NA_MEDIA}, e uma só partida por ${FALHA_NUMA_PARTIDA}.`;
  const quantas = media.partidas < PARTIDAS_NA_MEDIA ? `Média das ${media.partidas} partidas que já analisaste` : `Média das últimas ${PARTIDAS_NA_MEDIA} partidas`;
  return quadro('Tens jogado como alguém de', media.valor, `${quantas}. Esta: cerca de ${cercaDe(desta)}.`, naMedia);
}

const porqueNao = ({ desde, comAjuda }: PartidaGuardada): string =>
  comAjuda ? 'jogaste com ajuda (treinador, pistas ou jogadas mudadas)' : desde ? 'o começo já vinha feito da linha' : 'é curta, ou ficou decidida cedo';

const quadro = (titulo: string, rating: number, nota: string, aviso: string): HTMLElement[] => [
  el('h3', {}, titulo),
  el('p', { className: 'nivel-jogado' }, el('strong', {}, `cerca de ${cercaDe(rating)}`), el('small', {}, nota)),
  el('p', { className: 'nota' }, aviso),
];
