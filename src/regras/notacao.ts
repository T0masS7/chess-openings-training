const LETRAS: Record<string, string> = { K: 'R', Q: 'D', R: 'T', B: 'B', N: 'C' };

/** Converte notação inglesa para portuguesa: "Nf3" → "Cf3", "Rxe8" → "Txe8". */
export const notacaoPortuguesa = (san: string): string => san.replace(/[KQRBN]/g, (l) => LETRAS[l]!);

/** Escreve jogadas seguidas com os números: "1.e4 c6 2.d4 d5". */
export const escreverJogadas = (sans: readonly string[]): string =>
  sans.map((san, i) => `${i % 2 === 0 ? `${i / 2 + 1}.` : ''}${notacaoPortuguesa(san)}`).join(' ');
