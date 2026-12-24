import type { Peca } from './jogo.ts';

/** Como se chama cada peça numa frase. */
const NOMES: Readonly<Record<Peca, string>> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };

export const ARTIGO: Readonly<Record<Peca, 'o' | 'a'>> = { p: 'o', n: 'o', b: 'o', r: 'a', q: 'a', k: 'o' };

/** "a dama de d3". */
export const chamarPeca = ({ peca, casa }: { peca: Peca; casa: string }): string =>
  `${ARTIGO[peca]} ${NOMES[peca]} de ${casa}`;

export const comMaiuscula = (texto: string): string => texto[0]!.toUpperCase() + texto.slice(1);
