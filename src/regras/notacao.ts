const LETRAS: Record<string, string> = { K: 'R', Q: 'D', R: 'T', B: 'B', N: 'C' };

/** Converte notação inglesa para portuguesa: "Nf3" → "Cf3", "Rxe8" → "Txe8". */
export const notacaoPortuguesa = (san: string): string => san.replace(/[KQRBN]/g, (l) => LETRAS[l]!);
