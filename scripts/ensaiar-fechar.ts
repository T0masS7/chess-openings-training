/**
 * Fecha a app logo a seguir a acabar uma linha, volta a abri-la e confirma que a linha contou, no dia certo. Experimenta
 * três casos: uma linha nova, uma sem enganos, e uma em que o motor ainda estava a ver uma jogada fora da linha. Num
 * separador (PC e telemóvel) e como app instalada, numa janela só dela. Precisa do Playwright e de `npm run build`.
 *   npm run fechar [-- pasta para as capturas]
 */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import type { Linha } from '../src/repertorio/tipos.ts';
import { chromium, devices, escolherNivel, irPara, jogar, servir } from './ensaio.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- As páginas são do Playwright, que não tem tipos aqui. */
const [capturas] = process.argv.slice(2);
const PROGRESSO = 'treino-de-aberturas';
const A_MEIO = `${PROGRESSO}.a-meio`;
/** Uma linha curta de pretas, do nível 400. */
const linhas = lerAbertura(readFileSync('aberturas/caro-kann.pgn', 'utf8'), 'caro-kann.pgn').filter((l) => (l.nivel ?? 400) === 400);
const linha: Linha = linhas.sort((a, b) => a.jogadas.length - b.jogadas.length)[0]!;
const site = await servir('dist');

/** Um motor que nunca chega a responder: é como fechar a app mesmo a tempo. */
const MOTOR_LENTO = () => {
  window.Worker = class extends Worker {
    override postMessage(comando: string): void {
      if (!comando.startsWith('go')) super.postMessage(comando);
    }
  };
};

type Caso = 'nova' | 'sem-enganos' | 'motor-a-meio';

async function ensaiar(nome: string, instalada: boolean, opcoes: Record<string, unknown>, caso: Caso): Promise<void> {
  const perfil = mkdtempSync(join(tmpdir(), 'aberturas-'));
  const falhas: string[] = [];
  const abrir = async () => {
    // Só o Chromium inteiro abre uma janela de app: o que o Playwright usa sem ecrã não tem janelas.
    const janela = instalada && { channel: 'chromium', args: [`--app=${site.url}`] };
    const contexto = await chromium.launchPersistentContext(perfil, { ...opcoes, ...janela });
    const pagina = contexto.pages()[0] ?? (await contexto.newPage());
    pagina.setDefaultTimeout(20_000);
    pagina.on('pageerror', (e: Error) => falhas.push(e.message));
    if (caso === 'motor-a-meio') await pagina.addInitScript(MOTOR_LENTO);
    await pagina.goto(site.url);
    return { contexto, pagina };
  };
  const guardado = (pagina: any): Promise<any> => pagina.evaluate((chave: string) => JSON.parse(localStorage[chave] ?? '{}').linhas ?? {}, PROGRESSO);
  try {
    let { contexto, pagina } = await abrir();
    if (instalada) assert.ok(await pagina.evaluate(() => matchMedia('(display-mode: standalone)').matches), 'devia estar numa janela só dela');
    await escolherNivel(pagina);
    if (caso !== 'nova') {
      // Já aprendida ontem: hoje é o dia de a rever.
      await pagina.evaluate(([chave, id, ate]: [string, string, number]) => {
        const dados = JSON.parse(localStorage[chave]);
        const hoje = new Date().setHours(0, 0, 0, 0);
        dados.linhas = { [id]: { vezes: 1, erros: 0, ajudas: 0, seguidas: 1, dificuldade: 0.3, degrau: 0, volta: hoje, ate } };
        localStorage.setItem(chave, JSON.stringify(dados));
      }, [PROGRESSO, linha.id, linha.jogadas.length] as [string, string, number]);
      await pagina.reload();
      await pagina.waitForTimeout(400);
    }
    await irPara(pagina, { tipo: 'treino', origem: { abertura: linha.abertura, variante: linha.variante, linha: linha.id } });
    const tocar = async (texto: string) => (await pagina.waitForTimeout(380), await pagina.locator('.barra .botoes button:visible', { hasText: texto }).click());
    if (caso === 'nova') await tocar('Já sei esta linha');
    const feitas = (): Promise<number> => pagina.locator('.jogadas button').count();
    let desviou = caso !== 'motor-a-meio';
    for (let n = await feitas(); n < linha.jogadas.length; n = await feitas()) {
      const { cor, uci } = linha.jogadas[n]!;
      if (cor !== linha.cor) {
        await pagina.waitForFunction((k: number) => document.querySelectorAll('.jogadas button').length > k, n);
        await pagina.locator('.mensagem:visible', { hasText: 'tua vez' }).waitFor();
        continue;
      }
      if (!desviou) {
        desviou = true;
        await jogar(pagina, uci === 'a7a6' ? 'h7h6' : 'a7a6');
        await tocar('Repetir');
      }
      await jogar(pagina, uci);
      await pagina.waitForFunction((k: number) => document.querySelectorAll('.jogadas button').length > k, n);
    }
    // Acabou: fecha já, sem esperar por nada.
    await pagina.locator('.mensagem:visible', { hasText: caso === 'nova' ? 'Linha aprendida!' : 'Linha completa!' }).waitFor();
    if (capturas) await pagina.screenshot({ path: `${capturas}/fechar-${nome}-${caso}.png` });
    if (caso === 'motor-a-meio') {
      assert.equal((await guardado(pagina))[linha.id].vezes, 1, 'o motor ainda não respondeu');
      assert.match(await pagina.evaluate((chave: string) => localStorage[chave], A_MEIO), /"completa":true/);
    }
    await contexto.close();

    ({ contexto, pagina } = await abrir());
    const { vezes, erros, degrau, volta } = (await guardado(pagina))[linha.id];
    assert.deepEqual({ vezes, erros, degrau }, { vezes: caso === 'nova' ? 1 : 2, erros: 0, degrau: caso === 'sem-enganos' ? 1 : 0 }, `${nome}, ${caso}`);
    const dias = Math.round((volta - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
    assert.equal(dias, caso === 'sem-enganos' ? 3 : 1);
    assert.ok(!(await pagina.evaluate((chave: string) => localStorage[chave], A_MEIO)), 'não fica nada a meio');
    await irPara(pagina, { tipo: 'variante', origem: { abertura: linha.abertura, variante: linha.variante } });
    assert.match(await pagina.locator('main').innerText(), caso === 'sem-enganos' ? /2 de 3 · Volta daqui a 3 dias/ : /1 de 3 · Volta amanhã/);
    if (capturas) await pagina.screenshot({ path: `${capturas}/reaberta-${nome}-${caso}.png` });
    // Abrir outra vez não conta outra vez.
    await pagina.reload();
    await pagina.waitForTimeout(300);
    assert.equal((await guardado(pagina))[linha.id].vezes, vezes);
    await contexto.close();
    assert.deepEqual(falhas, []);
    console.log(`${nome}, ${caso}: certo`);
  } finally {
    rmSync(perfil, { recursive: true, force: true });
  }
}

const PC = { viewport: { width: 1280, height: 800 } };
const TELEMOVEL = devices['iPhone 13'];
/** O mesmo ecrã, mas sem fingir que é um telemóvel: a fingir, o Chromium deixa de dizer que é uma app instalada. */
const INSTALADA = { viewport: TELEMOVEL.viewport, hasTouch: true, deviceScaleFactor: TELEMOVEL.deviceScaleFactor };
try {
  for (const caso of ['nova', 'sem-enganos', 'motor-a-meio'] as const) {
    await Promise.all([ensaiar('pc', false, PC, caso), ensaiar('telemovel', false, TELEMOVEL, caso), ensaiar('instalada', true, INSTALADA, caso)]);
  }
} finally {
  site.fechar();
}
