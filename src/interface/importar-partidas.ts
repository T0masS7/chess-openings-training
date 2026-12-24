import { FaltaSaberQuemEs, lerPartidas } from '../partidas/ler-partidas.ts';
import type { MinhasPartidas } from '../partidas/minhas-partidas.ts';
import { MAX_PARTIDAS } from '../partidas/minhas-partidas.ts';
import type { PartidaGuardada } from '../partidas/partida-guardada.ts';
import type { Cor } from '../regras/jogo.ts';
import { el } from './dom.ts';
import { formulario } from './formulario.ts';
import { campoDoPgn, escolhaDoLado } from './importar-pgn.ts';

export const quantasPartidas = (n: number): string => (n === 1 ? '1 partida' : `${n} partidas`);

/** Guarda as que ainda não tens e diz o que aconteceu. */
export function guardarPartidas(minhas: MinhasPartidas, lidas: readonly PartidaGuardada[]): string {
  const novas = minhas.juntar(lidas);
  if (novas === null) throw new Error('Não há espaço neste navegador para guardar as partidas.');
  if (novas === 0) return 'Não há partidas novas.';
  const cheio = minhas.todas.length >= MAX_PARTIDAS ? ` A app guarda as últimas ${MAX_PARTIDAS}.` : '';
  return `${novas === 1 ? 'Entrou 1 partida nova' : `Entraram ${novas} partidas novas`}.${cheio}`;
}

/** Para as partidas do Lichess, de outro sítio, ou se o Chess.com não responder. */
export function importarPartidas(minhas: MinhasPartidas): Promise<string | null> {
  const texto = campoDoPgn('[White "…"]\n[Black "…"]\n\n1. e4 e5 2. Nf3 …');
  const nome = el('input', { type: 'text', maxLength: 50, value: minhas.nome, autocomplete: 'off', spellcheck: false });
  const lado = escolhaDoLado('O que o PGN disser');

  function importar(): string {
    const cor = (lado.value || undefined) as Cor | undefined;
    const { partidas, porAcabar, ignoradas, deOutros } = ler(texto.ler(), nome.value, cor);
    const fora = [
      porAcabar > 0 && `${quantasPartidas(porAcabar)} por acabar`,
      deOutros > 0 && `${quantasPartidas(deOutros)} sem o teu nome`,
      ignoradas > 0 && `${quantasPartidas(ignoradas)} que a app não consegue rever`,
    ].filter(Boolean);
    const deFora = fora.length > 0 ? ` Ficou de fora: ${fora.join(', ')}.` : '';
    if (partidas.length === 0) throw new Error(`Não encontrei partidas acabadas neste texto.${deFora}`);
    return guardarPartidas(minhas, partidas) + deFora;
  }

  return formulario({
    titulo: 'Partidas em PGN',
    campos: [
      ...texto.campos,
      el('label', {}, 'O teu nome no PGN', nome),
      el('label', {}, 'De que lado jogaste', lado),
    ],
    enviar: 'Importar',
    aoEnviar: importar,
  });
}

function ler(pgn: string, nome: string, cor: Cor | undefined): ReturnType<typeof lerPartidas> {
  try {
    return lerPartidas(pgn, { nome, cor });
  } catch (erro) {
    if (!(erro instanceof FaltaSaberQuemEs)) throw erro;
    throw new Error('Não sei de que lado jogaste. Escreve o teu nome como está no PGN, ou escolhe o lado.', {
      cause: erro,
    });
  }
}
