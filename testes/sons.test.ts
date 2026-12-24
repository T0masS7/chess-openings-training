import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONJUNTOS, Preferencias } from '../src/interface/preferencias.ts';
import { somDoLance, SONS } from '../src/interface/sons.ts';

const pasta = new URL('../public/sons/', import.meta.url);

describe('somDoLance', () => {
  it.each([
    ['e4', 'jogada'],
    ['Nf3', 'jogada'],
    ['exd5', 'captura'],
    ['O-O', 'roque'],
    ['O-O-O', 'roque'],
    ['e8=Q', 'promocao'],
    // Quando há mais do que uma coisa, vale a mais importante.
    ['exd8=Q', 'promocao'],
    ['Bxf7+', 'xeque'],
    ['O-O+', 'xeque'],
    ['e8=Q#', 'xeque'],
  ])('%s soa a %s', (san, som) => expect(somDoLance(san)).toBe(som));
});

describe('os ficheiros dos sons', () => {
  const ficheiros = CONJUNTOS.flatMap((c) => SONS.map((s) => `${c}/${s}.wav`));
  const abrir = (f: string) => readFileSync(new URL(f, pasta));

  it('cada conjunto tem todos os sons, não sobra nenhum, e juntos são leves', () => {
    const naPasta = (readdirSync(pasta, { recursive: true }) as string[]).filter((f) => f.endsWith('.wav'));
    expect(naPasta.sort()).toEqual([...ficheiros].sort());
    expect(ficheiros.reduce((soma, f) => soma + abrir(f).length, 0)).toBeLessThan(350_000);
  });

  it.each(ficheiros)('%s é um WAV simples, curto e começa logo', (ficheiro) => {
    const wav = abrir(ficheiro);
    const [formato, canais, taxa] = [wav.readUInt16LE(20), wav.readUInt16LE(22), wav.readUInt32LE(24)];
    expect([wav.toString('latin1', 0, 4), wav.toString('latin1', 8, 12), formato, canais]).toEqual(['RIFF', 'WAVE', 1, 1]);
    const amostras = Array.from({ length: (wav.length - 44) / 2 }, (_, i) => Math.abs(wav.readInt16LE(44 + i * 2)));
    expect(amostras.length / taxa).toBeLessThanOrEqual(0.5);
    // Um silêncio no início parecia um atraso.
    expect(amostras.findIndex((a) => a > 1600) / taxa).toBeLessThan(0.002);
    expect(amostras.at(-1)).toBeLessThan(200);
  });

  it('dizem de onde vêm e com que licença', () => {
    const texto = readFileSync(new URL('LEIA-ME.md', pasta), 'utf8');
    for (const parte of ['scripts/gerar-sons.py', 'GPL-3.0', ...SONS.map((s) => `${s}.wav`)]) expect(texto).toContain(parte);
  });
});

describe('volume', () => {
  const com = (guardado: string) => new Preferencias({ ler: () => guardado, gravar() {} });

  it('quem vem da versão 4 fica com 70% e com o som como estava', () => {
    for (const som of [true, false]) {
      const p = com(JSON.stringify({ tema: 'escuro', som }));
      expect([p.som, p.volume]).toEqual([som, 70]);
    }
  });

  it('guarda-se, e um valor estranho não estraga nada', () => {
    let texto = '{}';
    const armazem = { ler: () => texto, gravar: (_: string, novo: string) => void (texto = novo) };
    new Preferencias(armazem).volume = 35;
    expect(new Preferencias(armazem).volume).toBe(35);
    expect(['"alto"', 'null', '900', '-3'].map((v) => com(`{"volume":${v}}`).volume)).toEqual([70, 70, 100, 10]);
  });
});
