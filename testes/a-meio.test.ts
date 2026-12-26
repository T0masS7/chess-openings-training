import { describe, expect, it } from 'vitest';
import { PassagemEmCurso } from '../src/progresso/passagem.ts';
import { Progresso, type Armazem } from '../src/progresso/progresso.ts';
import type { Juizo } from '../src/treino/juiz.ts';

const A_MEIO = 'treino-de-aberturas.a-meio';
const LINHA = { id: 'Teste/e2e4 e7e5 g1f3 b8c6', ate: 4 };
const dia = (dias: number, hora = 18) => new Date(2026, 11, 24 + dias, hora).getTime();

function emMemoria(textos = new Map<string, string>()): Armazem & { textos: Map<string, string> } {
  return { textos, ler: (chave) => textos.get(chave) ?? null, gravar: (chave, texto) => void textos.set(chave, texto) };
}
/** Um motor que só responde quando se manda. */
function comMotor() {
  let responder!: (juizo: Juizo) => void;
  const passagem = new PassagemEmCurso();
  passagem.juntar(new Promise<Juizo>((r) => (responder = r)));
  return { passagem, responder };
}
const acabar = (p: Progresso, passagem: PassagemEmCurso, quando: number) =>
  p.registarQuandoAcabar(LINHA, (aMeio) => passagem.terminar(true, aMeio), quando);
function aprendida(armazem: Armazem): Progresso {
  const p = new Progresso(armazem);
  p.aprender(LINHA.id, dia(0), 4);
  return p;
}
const FRACA: Juizo = { efeito: 'erro-grave', antes: 0, depois: -300 };
const BOA: Juizo = { efeito: 'boa', antes: 10, depois: 0 };

describe('Acabar uma linha com o motor a meio', () => {
  it('se a app fechar logo, a linha conta na mesma quando abrir, com a data certa', async () => {
    const armazem = emMemoria();
    const { passagem } = comMotor();
    void acabar(aprendida(armazem), passagem, dia(1));
    // Fecha aqui: o motor nunca responde. Abre dois dias depois.
    const depois = new Progresso(armazem);
    expect(depois.registo(LINHA.id).vezes).toBe(1);
    depois.recuperarAMeio();
    expect(depois.registo(LINHA.id)).toMatchObject({ vezes: 2, erros: 0 });
    // Sem o motor, conta como "fora da linha": fica no mesmo passo e volta no dia seguinte ao do treino.
    expect(depois.marcacao(LINHA.id)).toEqual({ degrau: 0, volta: dia(2, 0) });
    expect([...depois.diario.values()].reduce((n, d) => n + d.linhas, 0)).toBe(2);
    expect(armazem.textos.get(A_MEIO)).toBe('');
    depois.recuperarAMeio();
    expect(depois.registo(LINHA.id).vezes).toBe(2);
  });

  it.each([[FRACA, 1], [BOA, 0]] as const)('se a app ficar aberta, vale o que o motor disser (%o)', async (juizo, erros) => {
    const armazem = emMemoria();
    const p = aprendida(armazem);
    const { passagem, responder } = comMotor();
    const espera = acabar(p, passagem, dia(1));
    expect(JSON.parse(armazem.textos.get(A_MEIO)!)).toHaveLength(1);
    responder(juizo);
    expect(await espera).toMatchObject({ erros, completa: true });
    expect(p.registo(LINHA.id)).toMatchObject({ vezes: 2, erros });
    expect(armazem.textos.get(A_MEIO)).toBe('');
    p.recuperarAMeio();
    expect(p.registo(LINHA.id).vezes).toBe(2);
  });

  it('com duas janelas, conta uma só vez', async () => {
    const armazem = emMemoria();
    const p = aprendida(armazem);
    const { passagem, responder } = comMotor();
    const espera = acabar(p, passagem, dia(1));
    const outra = new Progresso(armazem);
    outra.recuperarAMeio();
    responder(FRACA);
    await espera;
    expect(new Progresso(armazem).registo(LINHA.id).vezes).toBe(2);
  });

  it('sem nada por julgar, grava logo e não deixa nada a meio', async () => {
    const armazem = emMemoria();
    const p = aprendida(armazem);
    await acabar(p, new PassagemEmCurso(), dia(1));
    expect(p.marcacao(LINHA.id)?.degrau).toBe(1);
    expect(armazem.textos.has(A_MEIO)).toBe(false);
  });

  it('chamar outra vez não conta a dobrar, nem deixa outra a meio', async () => {
    const armazem = emMemoria();
    const p = aprendida(armazem);
    const { passagem, responder } = comMotor();
    const espera = acabar(p, passagem, dia(1));
    expect(await acabar(p, passagem, dia(1, 19))).toBeNull();
    expect(JSON.parse(armazem.textos.get(A_MEIO)!)).toHaveLength(1);
    responder(BOA);
    await espera;
    expect(p.registo(LINHA.id).vezes).toBe(2);
  });

  it('uma linha deixada a meio, sem erros que se conheçam, não conta', async () => {
    const armazem = emMemoria();
    const { passagem } = comMotor();
    void aprendida(armazem).registarQuandoAcabar(LINHA, (aMeio) => passagem.terminar(false, aMeio), dia(1));
    const depois = new Progresso(armazem);
    depois.recuperarAMeio();
    expect(depois.registo(LINHA.id).vezes).toBe(1);
  });

  it.each(['{estragado', '{}', '[null,{"id":3}]', '[{"id":"a","quando":1,"passagem":{"erros":-1,"completa":true}}]'])('ignora o que estiver estragado: %s', (texto) => {
    const armazem = emMemoria(new Map([[A_MEIO, texto]]));
    const p = new Progresso(armazem);
    p.recuperarAMeio();
    expect(p.linhasTreinadas).toBe(0);
  });

  it('sem espaço para guardar à parte, espera pelo motor como antes', async () => {
    const memoria = emMemoria();
    const p = aprendida({ ...memoria, gravar: (chave, texto) => { if (chave === A_MEIO) throw new Error('cheio'); memoria.gravar(chave, texto); } });
    const { passagem, responder } = comMotor();
    const espera = acabar(p, passagem, dia(1));
    responder(FRACA);
    await espera;
    expect(p.registo(LINHA.id)).toMatchObject({ vezes: 2, erros: 1 });
  });
});
