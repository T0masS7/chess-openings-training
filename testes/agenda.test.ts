import { describe, expect, it } from 'vitest';
import { agenda, horaDeExportar } from '../src/progresso/agenda.ts';
import { anotar, lerDiario, nivelDeAntes, ultimosDias, type Diario } from '../src/progresso/diario.ts';
import { daquiA } from '../src/progresso/erros.ts';
import type { Linha } from '../src/repertorio/tipos.ts';

const AGORA = new Date(2026, 11, 24, 18).getTime();
const DIA = 24 * 60 * 60 * 1000;

describe('os próximos dias', () => {
  const voltas: Record<string, number | null> = {
    nova: null,
    atrasada: daquiA(-5, AGORA),
    hoje: daquiA(0, AGORA),
    amanha: daquiA(1, AGORA),
    fimDeSemana: daquiA(3, AGORA),
    longe: daquiA(20, AGORA),
  };
  const linhas = Object.keys(voltas).map((id) => ({ id }) as Linha);
  const progresso = { marcacao: (id: string) => (voltas[id] ? { degrau: 0, volta: voltas[id] } : null) };

  it('as atrasadas contam para hoje e as que estão longe ficam de fora', () => {
    expect(agenda(linhas, progresso, 5, AGORA)).toEqual([2, 1, 0, 1, 0]);
  });
});

describe('lembrar de exportar', () => {
  const haDias = (dias: number) => AGORA - dias * DIA;
  it('só ao fim de duas semanas, e "Agora não" dá descanso', () => {
    const lembra = (exportado: number, lembrarDepois = 0) => horaDeExportar({ exportado, lembrarDepois }, AGORA);
    expect([lembra(0), lembra(haDias(13)), lembra(haDias(14))]).toEqual([false, false, true]);
    expect([lembra(haDias(30), AGORA + DIA), lembra(haDias(30), haDias(1))]).toEqual([false, true]);
  });
});

describe('o diário', () => {
  it('junta o que fizeste no mesmo dia, e os dias sem treino vêm a zeros', () => {
    const diario: Diario = new Map();
    anotar(diario, 'linhas', AGORA);
    anotar(diario, 'puzzles', AGORA, 510);
    anotar(diario, 'puzzles', AGORA + 60_000, 520);
    anotar(diario, 'erros', AGORA - 2 * DIA);
    const zeros = { linhas: 0, puzzles: 0, erros: 0 };
    expect(ultimosDias(diario, 3, AGORA)).toEqual([
      { ...zeros, dia: '2026-12-22', erros: 1 },
      { ...zeros, dia: '2026-12-23' },
      { dia: '2026-12-24', linhas: 1, puzzles: 2, erros: 0, nivel: 520 },
    ]);
  });

  it('compara o nível com o do dia mais antigo do último mês', () => {
    const diario = lerDiario({
      '2026-10-01': [0, 5, 0, 400],
      '2026-12-02': [1, 0, 0],
      '2026-12-05': [0, 3, 0, 480],
      '2026-12-20': [0, 3, 0, 500],
      '2026-12-24': [0, 3, 0, 530],
    });
    expect(nivelDeAntes(diario, 28, AGORA)).toEqual({ dia: '2026-12-05', nivel: 480 });
    expect(nivelDeAntes(lerDiario({ '2026-12-24': [0, 3, 0, 530] }), 28, AGORA)).toBeNull();
  });

  it('guarda no máximo um ano', () => {
    const diario: Diario = new Map();
    for (let i = 0; i < 400; i++) anotar(diario, 'linhas', daquiA(i, AGORA));
    expect(diario.size).toBe(365);
    expect(diario.has('2026-12-24')).toBe(false);
  });
});
