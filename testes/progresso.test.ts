import { describe, expect, it } from 'vitest';
import { BotRepertorio } from '../src/bot/bot-repertorio.ts';
import { PassagemEmCurso } from '../src/progresso/passagem.ts';
import { Progresso, type Armazem } from '../src/progresso/progresso.ts';
import type { Linha } from '../src/repertorio/tipos.ts';

function emMemoria(inicial: Record<string, string> = {}): Armazem & { textos: Map<string, string> } {
  const textos = new Map(Object.entries(inicial));
  return {
    textos,
    ler: (chave) => textos.get(chave) ?? null,
    gravar: (chave, texto) => void textos.set(chave, texto),
  };
}
const dia = (dias: number) => new Date(2026, 11, 24 + dias, 18).getTime();
const limpa = { erros: 0, comAjuda: false, completa: true };
const comErro = { erros: 2, comAjuda: false, completa: true };
const comAjuda = { erros: 0, comAjuda: true, completa: true };

describe('Progresso', () => {
  it('uma linha fica sabida ao terceiro dia em que acertas e deixa de o ser com um erro', () => {
    const p = new Progresso(emMemoria());
    expect(p.estado('a')).toBe('nova');
    p.registar('a', limpa, dia(0));
    p.registar('a', limpa, dia(1));
    expect(p.estado('a')).toBe('a-treinar');
    p.registar('a', limpa, dia(4));
    expect(p.estado('a')).toBe('sabida');
    p.registar('a', comErro, dia(11));
    expect(p.estado('a')).toBe('a-treinar');
    expect(p.registo('a')).toMatchObject({ vezes: 4, erros: 2, seguidas: 0 });
  });

  it('pedir pista não é erro, mas também não conta como saber', () => {
    const p = new Progresso(emMemoria());
    p.registar('a', limpa);
    p.registar('a', comAjuda);
    expect(p.registo('a')).toMatchObject({ erros: 0, ajudas: 1, seguidas: 0 });
  });

  it('uma linha deixada a meio só conta se houve erros', () => {
    const p = new Progresso(emMemoria());
    p.registar('a', { ...limpa, completa: false });
    expect(p.estado('a')).toBe('nova');
    p.registar('a', { ...comErro, completa: false });
    expect(p.registo('a')).toMatchObject({ vezes: 0, erros: 2 });
  });

  it('as linhas onde erras aparecem mais; as que sabes, menos', () => {
    const p = new Progresso(emMemoria());
    const nova = p.frequencia('nova');
    for (let i = 0; i < 3; i++) {
      p.registar('dificil', comErro);
      p.registar('facil', limpa);
    }
    expect(p.frequencia('dificil')).toBeGreaterThan(nova);
    expect(p.frequencia('facil')).toBeLessThan(nova);
    expect(p.frequencia('facil')).toBeGreaterThan(0);
  });

  it('guarda sozinho e volta a ler', () => {
    const armazem = emMemoria();
    const p = new Progresso(armazem);
    p.elo = 1100;
    p.registar('a', comErro);
    const outro = new Progresso(armazem);
    expect(outro.elo).toBe(1100);
    expect(outro.registo('a')).toEqual(p.registo('a'));
  });

  it('duas janelas abertas não apagam o progresso uma da outra', () => {
    const armazem = emMemoria();
    const [a, b] = [new Progresso(armazem), new Progresso(armazem)];
    a.registar('x', limpa);
    b.registar('y', limpa);
    expect(new Progresso(armazem).linhasTreinadas).toBe(2);
  });

  it('exporta e importa sem perder nada, e importar substitui', () => {
    const origem = new Progresso(emMemoria());
    origem.elo = 400;
    origem.registar('Caro/e2e4 c7c6', comErro);
    const destino = new Progresso(emMemoria());
    destino.registar('antiga', limpa);
    destino.importar(origem.exportar());
    expect(destino.exportar()).toBe(origem.exportar());
    expect(destino.estado('antiga')).toBe('nova');
    expect(destino.elo).toBe(400);
  });

  it('o Elo guardado leva também o nível antigo mais parecido, para a versão 3 abrir o ficheiro', () => {
    const p = new Progresso(emMemoria());
    p.elo = 1812;
    expect(JSON.parse(p.exportar())).toMatchObject({ versao: 1, nivel: 4, elo: 1800 });
  });

  it.each([
    ['texto solto', 'olá', /JSON válido/],
    ['JSON de outra app', '{"linhas":{}}', /não é desta app/],
    ['outra versão', '{"app":"treino-de-aberturas","versao":9}', /outra versão/],
    ['números impossíveis', '{"app":"treino-de-aberturas","versao":1,"nivel":1,"linhas":{"a":{"vezes":-1}}}', /"vezes"/],
    ['um Elo impossível', '{"app":"treino-de-aberturas","versao":1,"nivel":1,"elo":"alto","linhas":{}}', /elo/i],
    ['registo estragado', '{"app":"treino-de-aberturas","versao":1,"nivel":1,"linhas":{"a":null}}', /estragado/],
  ])('recusa %s e não mexe no que havia', (_, texto, erro) => {
    const p = new Progresso(emMemoria());
    p.registar('a', limpa);
    const antes = p.exportar();
    expect(() => p.importar(texto)).toThrow(erro);
    expect(p.exportar()).toBe(antes);
  });

  it('se o que estava guardado se estragou, recomeça, avisa e fica com uma cópia', () => {
    const armazem = emMemoria({ 'treino-de-aberturas': '{estragado' });
    const p = new Progresso(armazem);
    expect(p.aviso).toMatch(/estragado/);
    p.registar('a', limpa);
    expect(armazem.textos.get('treino-de-aberturas.estragado')).toBe('{estragado');
    expect(new Progresso(armazem).registo('a').vezes).toBe(1);
  });

  it('continua a funcionar se o navegador não deixar gravar', () => {
    const p = new Progresso({
      ler: () => null,
      gravar: () => {
        throw new Error('cheio');
      },
    });
    for (const quando of [0, 1, 4]) p.registar('a', limpa, dia(quando));
    expect(p.estado('a')).toBe('sabida');
    expect(p.aviso).toMatch(/não deixou guardar/);
  });
});

describe('PassagemEmCurso', () => {
  it('espera pelo motor, só conta erros verdadeiros e só termina uma vez', async () => {
    const passagem = new PassagemEmCurso();
    passagem.juntar(new Promise((r) => setTimeout(() => r({ efeito: 'erro-grave', antes: 0, depois: -300 }), 10)));
    passagem.juntar(Promise.resolve({ efeito: 'boa', antes: 10, depois: 0 }));
    passagem.juntar(Promise.reject(new Error('sem motor')));
    expect(await passagem.terminar(true)).toEqual({ erros: 1, comAjuda: false, foraDaLinha: true, completa: true });
    expect(await passagem.terminar(true)).toBeNull();
  });
});

describe('linhas difíceis mais frequentes', () => {
  const linhas = ['facil', 'media', 'dificil'].map((id) => ({ id }) as Linha);
  const vezes: Record<string, number> = { facil: 1, media: 1, dificil: 3 };

  it('saem mais, mas todas aparecem em cada ronda e nunca há duas iguais seguidas', () => {
    const bot = new BotRepertorio(() => linhas, Math.random, (l) => vezes[l.id]!);
    const saidas = Array.from({ length: 1000 }, () => bot.proximaLinha().id);
    const contar = (id: string) => saidas.filter((s) => s === id).length;
    expect(contar('dificil')).toBeGreaterThan(contar('facil') * 1.4);
    expect(contar('facil')).toBeGreaterThan(150);
    expect(saidas.some((s, i) => s === saidas[i - 1])).toBe(false);
  });

  it('com uma só linha, repete-a', () => {
    const bot = new BotRepertorio(() => linhas.slice(0, 1), Math.random, () => 3);
    expect([bot.proximaLinha().id, bot.proximaLinha().id]).toEqual(['facil', 'facil']);
  });
});
