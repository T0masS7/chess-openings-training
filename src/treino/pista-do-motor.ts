import type { Motor } from '../motor/motor.ts';
import { MATE } from '../motor/uci.ts';
import type { Jogo, Peca } from '../regras/jogo.ts';
import type { Pista } from './treino.ts';

const COM: Record<Peca, string> = {
  p: 'um peão',
  n: 'um cavalo',
  b: 'um bispo',
  r: 'uma torre',
  q: 'a dama',
  k: 'o rei',
};

/** Pista para quando já não há repertório: a melhor jogada segundo o Stockfish. */
export async function pistaDoMotor(
  motor: Motor,
  jogo: Jogo,
  sinal?: AbortSignal,
): Promise<Required<Pista>> {
  const [melhor] = await motor.analisar(
    { ...jogo.percurso, profundidade: 14, tempoMs: 2500 },
    sinal,
  );
  const lance = jogo.possiveis.find((l) => l.uci === melhor?.uci);
  if (!melhor || !lance) throw new Error('O motor não encontrou uma jogada.');

  const peca = COM[lance.peca];
  const haMate = melhor.pontos > MATE - 100;
  const ideia = lance.roque
    ? 'Põe o teu rei em segurança.'
    : haMate
      ? `Há xeque-mate forçado. Começa com ${peca}.`
      : lance.captura
        ? `Há uma captura boa com ${peca}.`
        : jogo.emXeque
          ? `Estás em xeque. Responde com ${peca}.`
          : `Procura uma boa jogada com ${peca}.`;
  return { ideia, jogada: { san: lance.san, uci: lance.uci } };
}
