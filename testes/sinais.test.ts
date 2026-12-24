import { describe, expect, it } from 'vitest';
import { desenhar, sinalNaCasa } from '../src/interface/sinais.ts';
import { CLASSES } from '../src/vantagem/classe.ts';

/** O desenho sem cor nenhuma: só as formas e a largura dos traços. */
const semCor = (svg: string) => svg.replace(/(fill|stroke)="[^"]*"/g, '');

describe('ícones das jogadas', () => {
  it('distinguem-se todos sem a cor', () => {
    expect(new Set(CLASSES.map((c) => semCor(desenhar(c)))).size).toBe(CLASSES.length);
  });

  it('nas pontas do tabuleiro encolhem e não saem da casa', () => {
    const medidas = (naPonta: boolean, emCima: boolean) => {
      const [x, y, escala] = sinalNaCasa('erro', naPonta, emCima).match(/-?[\d.]+/g)!.map(Number) as [number, number, number];
      return { direita: x + escala * 26, cima: y, lado: escala * 26 };
    };
    expect(medidas(false, false).direita).toBeGreaterThan(100);
    expect(medidas(true, false).direita).toBeCloseTo(100);
    expect(medidas(false, true).cima).toBe(0);
    expect(medidas(true, true).lado).toBeLessThan(medidas(true, false).lado);
    expect(medidas(true, false).lado).toBeLessThan(medidas(false, false).lado);
  });
});
