/**
 * Joga contra o bot no navegador, desiste e confirma o resumo: precisão, grupos de jogadas, sinais, e a partida
 * guardada em "As minhas partidas". Precisa do Playwright e de `npm run build` feito antes.
 *   npm run resumo [-- pasta para as capturas]
 */
import assert from 'node:assert/strict';
import { chromium, devices, escolherNivel, irPara, jogar, servir, sinaisNoTabuleiro } from './ensaio.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- As páginas são do Playwright, que não tem tipos aqui. */
const [capturas] = process.argv.slice(2);
/** Jogadas que quase sempre se podem fazer, com asneiras pelo meio. */
const PLANO = ['e2e4', 'd2d4', 'g1f3', 'b1c3', 'f1e2', 'c1f4', 'h2h4', 'a2a4', 'h4h5', 'a4a5', 'g2g3', 'b2b3', 'e1f1', 'h1h4', 'a1a4'];
const JOGADAS = 8;

async function ensaiar(nome: string, opcoes: Record<string, unknown>, url: string): Promise<void> {
  const contexto = await navegador.newContext({ ...opcoes, serviceWorkers: 'block' });
  const pagina = await contexto.newPage();
  pagina.setDefaultTimeout(60_000);
  const falhas: string[] = [];
  pagina.on('pageerror', (e: Error) => falhas.push(e.message));
  const capturar = async (qual: string) => capturas && (await pagina.screenshot({ path: `${capturas}/${nome}-${qual}.png` }));
  const botao = (texto: string | RegExp) => pagina.locator('button:visible', { hasText: texto }).first();
  const tua = () => pagina.locator('.mensagem:visible', { hasText: /tua vez|Boa sorte/ }).waitFor();

  await pagina.goto(url);
  await escolherNivel(pagina);
  await pagina.waitForTimeout(300);
  await irPara(pagina, { tipo: 'jogar' });
  await botao('De brancas').click();
  await tua();
  let feitas = 0;
  const plano = [...PLANO];
  const quantas = () => pagina.locator('.jogadas button').count() as Promise<number>;
  /** Uma jogada do plano ou, se o bot as tiver estragado todas, a primeira que o tabuleiro deixar. */
  async function jogarUma(): Promise<boolean> {
    const antes = await quantas();
    while (plano.length > 0) {
      await jogar(pagina, plano.shift()!);
      await pagina.waitForTimeout(250);
      if ((await quantas()) > antes) return true;
    }
    const caixa = await pagina.locator('.tabuleiro cg-board').boundingBox();
    for (let casa = 63; casa >= 0; casa--) {
      await pagina.mouse.click(caixa.x + (((casa % 8) + 0.5) * caixa.width) / 8, caixa.y + ((Math.floor(casa / 8) + 0.5) * caixa.height) / 8);
      const alvo: { x: number; y: number } | null = await pagina.evaluate(() => {
        const r = document.querySelector('.tabuleiro square.move-dest')?.getBoundingClientRect();
        return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
      });
      if (!alvo) continue;
      await pagina.mouse.click(alvo.x, alvo.y);
      await pagina.waitForTimeout(250);
      if ((await quantas()) > antes) return true;
    }
    return false;
  }
  while (feitas < JOGADAS && (await jogarUma())) {
    feitas++;
    // O treinador pode avisar: joga-se assim mesmo.
    await Promise.race([tua(), botao('Jogar assim').waitFor()]);
    await pagina.waitForTimeout(400);
    if (await botao('Jogar assim').isVisible()) await botao('Jogar assim').click();
    await tua();
  }
  assert.ok(feitas >= 5, `só consegui fazer ${feitas} jogadas`);
  await botao('Desistir e ver o resumo').click();
  await pagina.locator('.resumo-da-partida .medidor').first().waitFor();
  await pagina.waitForTimeout(400);
  await capturar('bot-resumo');

  assert.match(await pagina.locator('.resumo-da-partida').innerText(), /Não se compara com a do Chess.com/);
  // O bot joga sozinho a última: conto as minhas no resumo.
  const minhas = await pagina.locator('.de-quem:visible .grupo-de-jogadas strong').allInnerTexts();
  assert.equal(minhas.map(Number).reduce((a: number, b: number) => a + b, 0), feitas, 'cada jogada conta uma vez');
  await pagina.locator('.de-quem:visible .grupo-de-jogadas').first().click();
  await pagina.waitForTimeout(500);
  assert.equal((await sinaisNoTabuleiro(pagina)).length, 1, 'ao tocar num grupo vê-se o sinal da jogada');
  assert.equal(await pagina.locator('.grupo-de-jogadas.atual').count(), 1);
  await capturar('bot-jogada');
  await botao('As dele').click();
  await pagina.locator('.de-quem:visible .grupo-de-jogadas').last().click();
  await pagina.waitForTimeout(300);

  await irPara(pagina, { tipo: 'partidas' });
  await pagina.locator('.item', { hasText: 'contra o bot de' }).waitFor();
  await capturar('bot-lista');
  await pagina.locator('.item', { hasText: 'contra o bot de' }).click();
  await pagina.locator('.mensagem:visible').first().waitFor();
  await pagina.waitForTimeout(300);
  await capturar('bot-rever');
  assert.deepEqual(falhas, []);
  await contexto.close();
  console.log(`${nome}: certo, com ${feitas} jogadas.`);
}

const site = await servir('dist');
const navegador = await chromium.launch();
try {
  await Promise.all([
    ensaiar('pc', { viewport: { width: 1280, height: 800 } }, site.url),
    ensaiar('telemovel', { ...devices['iPhone 13'], defaultBrowserType: undefined }, site.url),
  ]);
} finally {
  await navegador.close();
  site.fechar();
}
process.exit(0);
