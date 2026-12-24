import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { atrasada, INTERVALOS, lerMarcacao, remarcar, repartir, vence } from '../src/progresso/calendario.ts';
import { daquiA } from '../src/progresso/erros.ts';
import { Progresso, type Passagem } from '../src/progresso/progresso.ts';
import { organizar } from '../src/repertorio/catalogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { linhasPorDia, MUITAS_ATRASADAS, quantasAtrasadas, treinoDeHoje } from '../src/treino/hoje.ts';

const HORA = 60 * 60 * 1000;
/** Uma tarde qualquer, para as horas não estarem certinhas. */
const INICIO = new Date(2026, 11, 24, 16, 20).getTime();
/** A mesma hora, daqui a `dias` dias, mesmo que a hora mude pelo caminho. */
const noDia = (dias: number) => daquiA(dias, INICIO) + 16 * HORA;
const limpa: Passagem = { erros: 0, comAjuda: false, completa: true };
const comErro: Passagem = { ...limpa, erros: 1 };

const novo = () => new Progresso({ ler: () => null, gravar: () => {} });
const diasAte = (p: Progresso, id: string, hoje: number) =>
  Math.round((p.marcacao(id, noDia(hoje))!.volta - daquiA(hoje, INICIO)) / (24 * HORA));

describe('quando volta uma linha', () => {
  it('acertando sempre no dia marcado, passa por 1, 3, 7, 14, 30 e 60 dias, e fica nos 60', () => {
    const p = novo();
    let dia = 0;
    p.aprender('a', noDia(dia));
    const esperas = [diasAte(p, 'a', dia)];
    for (let i = 0; i < 6; i++) {
      dia += esperas.at(-1)!;
      p.registar('a', limpa, noDia(dia));
      esperas.push(diasAte(p, 'a', dia));
    }
    expect(esperas).toEqual([...INTERVALOS, 60]);
  });

  it('fica sabida ao acertares em três dias diferentes, e não três vezes no mesmo dia', () => {
    const p = novo();
    p.aprender('a', noDia(0));
    for (let i = 0; i < 5; i++) p.registar('a', limpa, noDia(0) + i);
    expect([p.estado('a'), diasAte(p, 'a', 0)]).toEqual(['a-treinar', 1]);
    p.registar('a', limpa, noDia(1));
    expect(p.estado('a')).toBe('a-treinar');
    p.registar('a', limpa, noDia(4));
    expect([p.estado('a'), diasAte(p, 'a', 4)]).toEqual(['sabida', 7]);
  });

  it('falhar aos 30 dias: volta amanhã e, se acertares, daí a 7 dias', () => {
    const p = novo();
    p.aprender('a', noDia(0));
    for (const dia of [1, 4, 11, 25]) p.registar('a', limpa, noDia(dia));
    expect(diasAte(p, 'a', 25)).toBe(30);
    p.registar('a', comErro, noDia(55));
    expect([p.estado('a'), diasAte(p, 'a', 55)]).toEqual(['a-treinar', 1]);
    p.registar('a', limpa, noDia(56));
    expect([p.estado('a'), diasAte(p, 'a', 56)]).toEqual(['sabida', 7]);
  });

  it('falhar uma linha de 60 dias e repeti-la logo a seguir não a dá outra vez como sabida', () => {
    const p = novo();
    for (const dia of [0, 1, 4, 11, 25, 55]) p.registar('l', limpa, noDia(dia));
    p.registar('l', comErro, noDia(115));
    p.registar('l', limpa, noDia(115));
    expect([p.estado('l'), diasAte(p, 'l', 115)]).toEqual(['a-treinar', 1]);
    p.registar('l', limpa, noDia(116));
    expect(p.estado('l')).toBe('sabida');
  });

  it('com pista, ou com outra jogada boa, repete o mesmo intervalo', () => {
    for (const passagem of [{ ...limpa, comAjuda: true }, { ...limpa, foraDaLinha: true }]) {
      const p = novo();
      p.aprender('a', noDia(0));
      p.registar('a', limpa, noDia(1));
      p.registar('a', passagem, noDia(4));
      expect([p.estado('a'), diasAte(p, 'a', 4)]).toEqual(['a-treinar', 3]);
    }
  });

  it('treinar antes do dia não muda a data, mas errar traz a linha para amanhã', () => {
    const antes = { degrau: 3, volta: daquiA(10, INICIO) };
    expect(remarcar(antes, 'certa', INICIO)).toEqual(antes);
    expect(remarcar(antes, 'com-ajuda', INICIO)).toEqual(antes);
    expect(remarcar(antes, 'errada', INICIO)).toEqual({ degrau: 0, volta: daquiA(1, INICIO) });
  });

  it('aprender uma linha não conta como erro, e só conta uma vez', () => {
    const p = novo();
    p.aprender('a', noDia(0));
    expect(p.registo('a')).toMatchObject({ vezes: 1, erros: 0, ajudas: 0 });
    p.registar('a', comErro, noDia(1));
    const depois = p.registo('a');
    p.aprender('a', noDia(1));
    expect(p.registo('a')).toEqual(depois);
  });

  it('as de hoje ainda não estão atrasadas; um relógio trocado não esconde uma linha', () => {
    const de = (dias: number) => ({ degrau: 0, volta: daquiA(dias, INICIO) });
    expect([-1, 0, 1].map((d) => [vence(de(d), INICIO), atrasada(de(d), INICIO)])).toEqual([
      [true, true],
      [true, false],
      [false, false],
    ]);
    expect([60, 400].map((d) => vence(de(d), INICIO))).toEqual([false, true]);
  });

  it('uma data estragada conta como se não houvesse data', () => {
    expect(lerMarcacao(2, 1_766_000_000_000)).toEqual({ degrau: 2, volta: 1_766_000_000_000 });
    for (const [degrau, volta] of [[9, 1], [-1, 1], [1.5, 1], [1, 'x'], [1, -5], [1, 1e300], [undefined, 1]]) {
      expect(lerMarcacao(degrau, volta)).toBeNull();
    }
  });
});

describe('repartir pelas próximas semanas', () => {
  it('começa hoje, não enche nenhum dia e conta com as que já lá estão', () => {
    const datas = repartir(5, [daquiA(0, INICIO), daquiA(1, INICIO), daquiA(1, INICIO)], 2, INICIO);
    expect(datas).toEqual([0, 2, 2, 3, 3].map((d) => daquiA(d, INICIO)));
  });
});

describe('dar datas a muitas linhas', () => {
  const ids = (n: number, nome = 'l') => Array.from({ length: n }, (_, i) => `${nome}${i}`);
  /** Linhas da versão 5, sem data. */
  const daVersao5 = (sabidas: number, porSaber: number) => {
    const linha = (seguidas: number, dificuldade: number) => ({ vezes: 3, erros: 0, ajudas: 0, seguidas, dificuldade });
    const linhas = {
      ...Object.fromEntries(ids(sabidas, 's').map((id) => [id, linha(2, 0.9)])),
      ...Object.fromEntries(ids(porSaber, 'n').map((id) => [id, linha(0, 0.1)])),
    };
    const texto = JSON.stringify({ app: 'treino-de-aberturas', versao: 1, nivel: 1, linhas, importadas: [] });
    return new Progresso({ ler: () => texto, gravar: () => {} });
  };
  const volta = (p: Progresso, id: string) => p.registo(id).volta!;

  it('primeiro as que ainda não sabias, mesmo que as sabidas sejam mais difíceis', () => {
    const p = daVersao5(10, 5);
    p.espalhar(9, INICIO);
    expect(Math.max(...ids(5, 'n').map((id) => volta(p, id)))).toBeLessThanOrEqual(
      Math.min(...ids(10, 's').map((id) => volta(p, id))),
    );
  });

  it('por muitas que sejam, voltam todas dentro de 42 dias', () => {
    const p = daVersao5(150, 0);
    p.espalhar(3, INICIO);
    expect(Math.max(...ids(150, 's').map((id) => volta(p, id)))).toBeLessThan(daquiA(42, INICIO));
  });

  it('com o calendário cheio, nenhuma fica marcada para lá dos 60 dias', () => {
    const cheio = Array.from({ length: 61 }, (_, dia) => daquiA(dia, INICIO));
    const datas = repartir(70, cheio, 1, INICIO);
    expect(datas).toHaveLength(70);
    expect(datas.at(-1)).toBeLessThanOrEqual(daquiA(60, INICIO));
  });

  it('ao ligar uma abertura parada há muito, as atrasadas repartem-se e as outras ficam como estão', () => {
    const p = novo();
    ids(20).forEach((id) => p.aprender(id, noDia(0)));
    p.aprender('de amanhã', noDia(29));
    p.retomar([...ids(20), 'de amanhã'], 5, noDia(30));
    const porDia = Map.groupBy(ids(20), (id) => volta(p, id));
    expect(Math.max(...[...porDia.values()].map((l) => l.length))).toBeLessThanOrEqual(2);
    expect(volta(p, 'de amanhã')).toBe(daquiA(30, INICIO));
  });

  it('se forem poucas, não mexe em nada', () => {
    const p = novo();
    ids(3).forEach((id) => p.aprender(id, noDia(0)));
    p.retomar(ids(3), 5, noDia(30));
    expect(ids(3).every((id) => volta(p, id) === daquiA(1, INICIO))).toBe(true);
  });
});

// ---------- 90 dias ----------

const pasta = new URL('../aberturas/', import.meta.url);
const aberturas = organizar(
  readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f)),
);
const tres = aberturas.filter((a) => ['Caro-Kann', 'Sistema London', 'Slav Defense'].includes(a.nome));

/** Números à sorte, mas sempre os mesmos: o teste não pode passar umas vezes e outras não. */
function sorte(semente: number): () => number {
  return () => {
    semente = (semente + 0x6d2b79f5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIAS = 90;
const TREINA: Record<string, (dia: number) => boolean> = {
  'todos os dias': () => true,
  '5 dias por semana': (dia) => dia % 7 < 5,
  'com 2 semanas de pausa': (dia) => dia < 40 || dia >= 54,
};

/** Um progresso como o da versão 5: linhas sabidas ou a rever, todas sem data. */
function daVersao5(sabidas: number, aRever: number): Progresso {
  const linhas = aberturas.flatMap((a) => a.linhas).slice(0, sabidas + aRever);
  const registo = { vezes: 2, erros: 0, ajudas: 0, seguidas: 2, dificuldade: 0.18 };
  const p = novo();
  p.importar(
    JSON.stringify({
      ...{ app: 'treino-de-aberturas', versao: 1, nivel: 1 },
      linhas: Object.fromEntries(linhas.map((l, i) => [l.id, i < sabidas ? registo : { ...registo, seguidas: 0 }])),
    }),
  );
  return p;
}

function simular(perfil: string, minutos: number, sabidas: number, semente: number) {
  const aleatorio = sorte(semente);
  const quais = sabidas > 60 ? aberturas : tres;
  const p = daVersao5(sabidas, sabidas === 0 ? 0 : 6);
  p.espalhar(linhasPorDia(minutos), noDia(0));
  let [maiorEspera, novas, diasFechados] = [0, 0, 0];
  for (let dia = 0; dia < DIAS; dia++) {
    if (!TREINA[perfil]!(dia)) continue;
    const agora = noDia(dia);
    const atrasadas = quantasAtrasadas(quais, p, agora);
    const passos = treinoDeHoje(quais, p, { minutos, agora, aleatorio });
    const estreias = passos.filter((x) => x.tipo === 'nova').length;
    if (atrasadas > MUITAS_ATRASADAS) {
      expect(estreias).toBe(0);
      diasFechados++;
    }
    novas += estreias;
    for (const passo of passos) {
      if (passo.tipo === 'nova') p.aprender(passo.linha.id, agora, passo.linha.jogadas.length);
      if (passo.tipo !== 'rever') continue;
      const { id } = passo.linha;
      const espera = -diasAte(p, id, dia);
      // Nas 3 semanas depois da pausa, a espera já traz os 14 dias em que não treinaste.
      const daPausa = perfil.includes('pausa') && dia >= 54 && dia < 75 ? 14 : 0;
      maiorEspera = Math.max(maiorEspera, espera - daPausa);
      const sorteio = aleatorio();
      p.registar(id, { ...limpa, erros: sorteio < 0.2 ? 1 : 0, comAjuda: sorteio >= 0.2 && sorteio < 0.3 }, agora);
    }
  }
  const conhecidas = quais.flatMap((a) => a.linhas).filter((l) => p.estado(l.id) !== 'nova');
  const fim = noDia(DIAS);
  const esquecidas = conhecidas.filter((l) => {
    const { volta } = p.marcacao(l.id, fim)!;
    return p.registo(l.id).volta === undefined || (fim - volta) / (24 * HORA) > 14;
  });
  return { maiorEspera, novas, diasFechados, esquecidas: esquecidas.length, conhecidas: conhecidas.length };
}

describe('90 dias de treino', () => {
  const casos = Object.keys(TREINA).flatMap((perfil) =>
    [5, 10, 20].flatMap((minutos) => [0, 60, 120].map((sabidas) => ({ perfil, minutos, sabidas }))),
  );

  it.each(casos)('$perfil, $minutos minutos, $sabidas já sabidas: nenhuma linha fica esquecida', (caso) => {
    for (const semente of [1, 2, 3]) {
      const r = simular(caso.perfil, caso.minutos, caso.sabidas, semente);
      expect(r.esquecidas).toBe(0);
      expect(r.maiorEspera).toBeLessThanOrEqual(14);
      expect(r.novas).toBeGreaterThan(0);
    }
  });

  it('com 10 minutos todos os dias, nenhuma espera mais de uma semana', () => {
    for (const sabidas of [0, 60]) {
      expect(simular('todos os dias', 10, sabidas, 7).maiorEspera).toBeLessThanOrEqual(7);
    }
  });
});
