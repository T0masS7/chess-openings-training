import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { jogoDe, reporAnalise } from '../src/partidas/analisar.ts';
import { MinhasPartidas } from '../src/partidas/minhas-partidas.ts';
import { resumoDaPartida } from '../src/partidas/resumo.ts';
import { Progresso } from '../src/progresso/progresso.ts';

/** Quem atualiza de uma versão 7 fica com tudo. Cada ficheiro é o que essa versão deixou guardado num aparelho. */
const CHAVE = 'treino-de-aberturas';
const partidasEm = (texto: string) => JSON.parse(texto).partidas;

describe.each(['7.0', '7.1', '7.2', '7.3', '7.4'])('quem vem da versão %s', (versao) => {
  const guardado: Record<string, string> = JSON.parse(readFileSync(new URL(`./dados/aparelho-v${versao}.json`, import.meta.url), 'utf8'));
  function aparelho() {
    const textos = new Map(Object.entries(guardado));
    const armazem = {
      ler: (chave: string) => textos.get(chave) ?? null,
      gravar: (chave: string, texto: string) => void textos.set(chave, texto),
    };
    return { textos, armazem };
  }

  it('abre com tudo, e volta a gravar tudo', () => {
    const { textos, armazem } = aparelho();
    const antes = JSON.parse(textos.get(CHAVE)!);
    const p = new Progresso(armazem);
    expect(p.aviso).toBeNull();
    expect(p.linhasTreinadas).toBe(Object.keys(antes.linhas).length);
    expect([...p.diario.values()].filter((d) => d.falhas).length).toBeGreaterThan(1);
    p.baterRecorde('perigo', 99);
    const { gravadoPela: _, recordes, ...depois } = JSON.parse(textos.get(CHAVE)!);
    const { gravadoPela: __, recordes: outros, ...igual } = antes;
    expect(depois).toEqual(igual);
    expect(recordes).toEqual({ ...outros, perigo: 99 });
  });

  it('o ficheiro exportado abre noutro aparelho', () => {
    const { armazem, textos } = aparelho();
    const texto = new Progresso(armazem).exportar();
    const novo = new Map<string, string>();
    const outro = new Progresso({ ler: (c) => novo.get(c) ?? null, gravar: (c, t) => void novo.set(c, t) });
    outro.importar(texto);
    expect(JSON.parse(outro.exportar()).linhas).toEqual(JSON.parse(textos.get(CHAVE)!).linhas);
  });

  it('as partidas ficam com o relógio, as sequências e o resumo', () => {
    const { armazem, textos } = aparelho();
    for (const [minhas, chave] of [[new MinhasPartidas(armazem), `${CHAVE}.partidas`], [MinhasPartidas.contraOBot(armazem), `${CHAVE}.partidas-bot`]] as const) {
      expect(minhas.todas).toEqual(partidasEm(textos.get(chave)!));
      const partida = minhas.todas[0]!;
      const jogo = jogoDe(partida);
      const { jogadas } = resumoDaPartida({ jogo, cor: partida.cor, avaliacoes: reporAnalise(jogo, partida.analise!), doRepertorio: () => false });
      expect(jogadas).toHaveLength(partida.lances.split(' ').length);
      // Uma partida sem erros não tem sequências: basta que uma as tenha.
      expect(minhas.todas.some((p) => Object.keys(p.analise?.sequencias ?? {}).length > 0)).toBe(true);
    }
    expect(new MinhasPartidas(armazem).todas[0]!.relogio).toHaveLength(37);
  });
});
