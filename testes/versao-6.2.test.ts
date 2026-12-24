import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { jogoDe, reporAnalise } from '../src/partidas/analisar.ts';
import { MinhasPartidas } from '../src/partidas/minhas-partidas.ts';
import { resumoDaPartida } from '../src/partidas/resumo.ts';
import { Revisao } from '../src/partidas/revisao.ts';
import { Progresso } from '../src/progresso/progresso.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';

/** Quem atualiza da versão 6.2 fica com tudo: o progresso, as partidas já analisadas e a revisão a meio. */
const ler = (caminho: string) => readFileSync(new URL(caminho, import.meta.url), 'utf8');
/** Abertura → variante → ids das linhas. */
const antigas: Record<string, Record<string, string[]>> = JSON.parse(ler('./dados/linhas-v6.2.json'));
/** Tudo o que a própria 6.2 deixou guardado num aparelho, com uma partida inventada. */
const guardado: Record<string, string> = JSON.parse(ler('./dados/aparelho-v6.2.json'));

const CHAVE = 'treino-de-aberturas';
const pasta = new URL('../aberturas/', import.meta.url);
const linhas = readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f));

function aparelho() {
  const textos = new Map(Object.entries(guardado));
  const armazem = {
    ler: (chave: string) => textos.get(chave) ?? null,
    gravar: (chave: string, texto: string) => void textos.set(chave, texto),
  };
  return { textos, armazem, abrir: () => new Progresso(armazem) };
}
/** A 6.2 lê tudo, deita fora o que não conhece e volta a gravar. */
function gravarComoA62(texto: string): string {
  const { errosDasPartidas = [], dias = {}, ...resto } = JSON.parse(texto);
  return JSON.stringify({
    ...resto,
    errosDasPartidas: errosDasPartidas.map(({ oportunidade: _, ...e }: Record<string, unknown>) => e),
    dias: Object.fromEntries(Object.entries(dias).map(([dia, valores]) => [dia, (valores as unknown[]).slice(0, 4).filter((v) => v !== null)])),
    gravadoPela: 6.2,
  });
}

describe('quem vem da versão 6.2', () => {
  it('encontra as 282 linhas, com o mesmo id e na mesma variante, menos a que passou a armadilha', () => {
    const onde = new Map(linhas.map((l) => [l.id, `${l.abertura}/${l.variante}`]));
    const ids = Object.entries(antigas).flatMap(([a, dela]) => Object.entries(dela).flatMap(([v, i]) => i.map((id) => [id, `${a}/${v}`] as const)));
    expect(ids).toHaveLength(282);
    const mudaram = ids.filter(([id, sitio]) => onde.get(id) !== sitio);
    expect(mudaram.map(([id, sitio]) => [sitio, onde.get(id)])).toEqual([['Caro-Kann/Exchange Variation', 'Caro-Kann/Armadilhas']]);
  });

  it('abre com tudo, e volta a exportar tudo', () => {
    const { textos, abrir } = aparelho();
    const antes = JSON.parse(textos.get(CHAVE)!);
    const p = abrir();
    expect(p.aviso).toBeNull();
    expect([p.elo, p.nivelDasLinhas, p.manterTreinadas, p.recorde('perigo')]).toEqual([600, 400, true, 14]);
    expect([p.linhasTreinadas, p.errosGuardados.total, p.puzzles.feitos, p.importadas.length]).toEqual([47, 2, 12, 1]);
    p.baterRecorde('perigo', 15);
    const { gravadoPela, recordes, ...depois } = JSON.parse(textos.get(CHAVE)!);
    expect([gravadoPela, recordes]).toEqual([7, { perigo: 15 }]);
    const { gravadoPela: _, recordes: __, ...igual } = antes;
    expect(depois).toEqual(igual);
  });

  it('a partida já analisada tem logo resumo, e a revisão continua onde ia', () => {
    const { armazem } = aparelho();
    const [minhas, progresso] = [new MinhasPartidas(armazem), new Progresso(armazem)];
    expect(minhas.todas).toHaveLength(2);
    const partida = minhas.todas[1]!;
    const jogo = jogoDe(partida);
    const pedido = { avaliacoes: reporAnalise(jogo, partida.analise!), doRepertorio: () => false };
    const revisao = new Revisao({ ...pedido, partida, minhas, progresso });
    expect([revisao.erros.length, revisao.acabou]).toEqual([1, true]);
    const resumo = resumoDaPartida({ ...pedido, jogo, cor: partida.cor });
    expect(resumo.jogadas).toHaveLength(partida.lances.split(' ').length);
    expect(resumo.precisao.tu).toBeGreaterThan(50);
  });
});

describe('a versão 6.2 aberta noutro separador', () => {
  it('grava por cima, e o que é novo volta', () => {
    const { textos, armazem, abrir } = aparelho();
    const p = abrir();
    const hoje = Date.now();
    p.guardarErros([{ fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', jogada: 'a2a3', oportunidade: true }], hoje);
    p.anotarFalhas(['garfo', 'garfo', 'outra'], hoje);
    const [erros, diario] = [p.errosPorRever(), new Map(p.diario)];
    expect(diario.size).toBeGreaterThan(5);

    textos.set(CHAVE, gravarComoA62(textos.get(CHAVE)!));
    textos.set(`${CHAVE}.espelho-3`, '{"marca":"espelho-6","linhas":{}}');
    expect(textos.get(CHAVE)).not.toMatch(/oportunidade|"partidas"/);
    const depois = new Progresso(armazem);
    expect(depois.errosPorRever()).toEqual(erros);
    expect(depois.diario).toEqual(diario);
  });

  it('o que lá treinaste entretanto não se perde', () => {
    const { textos, armazem, abrir } = aparelho();
    abrir().anotarFalhas(['mate'], Date.now());
    const da62 = JSON.parse(gravarComoA62(textos.get(CHAVE)!));
    da62.dias['2026-12-01'] = [3, 2, 1];
    textos.set(CHAVE, JSON.stringify(da62));
    const { diario } = new Progresso(armazem);
    expect(diario.get('2026-12-01')).toEqual({ linhas: 3, puzzles: 2, erros: 1 });
    expect([...diario.values()].filter((d) => d.falhas)).toMatchObject([{ falhas: { partidas: 1, mate: 1 } }]);
  });
});
