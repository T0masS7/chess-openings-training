/**
 * Joga contra o bot no navegador, desiste e confirma o resumo: precisão, grupos de jogadas, sinais, e a partida
 * guardada em "As minhas partidas". O bot responde sempre o mesmo, e as contas são do motor a sério. Se falhar, deixa em
 * `ensaios-falhados/` uma captura e o que correu mal. Precisa do Playwright e de `npm run build` feito antes.
 *   npm run resumo [-- pasta para as capturas]
 */
import assert from 'node:assert/strict';
import { botDeRespostas, chromium, devices, escolherNivel, guardarFalha, irPara, jogar, servir, sinaisNoTabuleiro } from './ensaio.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- As páginas são do Playwright, que não tem tipos aqui. */
const [capturas] = process.argv.slice(2);
/** A partida toda. Só a 5.ª jogada é má: dá um bispo, e o treinador avisa. */
const PARTIDA = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 d7d6 c1h6 g7h6 e1g1 f8g7 b1c3 e8g8 a2a3 a7a6';
const A_MA = 'c1h6';
const MINHAS = PARTIDA.split(' ').filter((_, i) => i % 2 === 0);

async function ensaiar(nome: string, opcoes: Record<string, unknown>, url: string): Promise<void> {
  const contexto = await navegador.newContext({ ...opcoes, serviceWorkers: 'block' });
  await botDeRespostas(contexto, [['brancas', PARTIDA]]);
  const pagina = await contexto.newPage();
  const falhas: string[] = [];
  pagina.on('pageerror', (e: Error) => falhas.push(e.message));
  try {
    await experimentar(nome, pagina, url);
    assert.deepEqual(falhas, []);
  } catch (erro) {
    throw await guardarFalha(`resumo-${nome}`, pagina, erro as Error, falhas);
  }
  await contexto.close();
  console.log(`${nome}: certo, com ${MINHAS.length} jogadas.`);
}

async function experimentar(nome: string, pagina: any, url: string): Promise<void> {
  pagina.setDefaultTimeout(30_000);
  const capturar = async (qual: string) => capturas && (await pagina.screenshot({ path: `${capturas}/${nome}-${qual}.png` }));
  const botao = (texto: string | RegExp) => pagina.locator('button:visible', { hasText: texto }).first();
  const tua = () => pagina.locator('.mensagem:visible', { hasText: /tua vez|Boa sorte/ }).waitFor();
  const haver = (n: number) => pagina.waitForFunction((k: number) => document.querySelectorAll('.jogadas button').length === k, n);

  await pagina.goto(url);
  await escolherNivel(pagina);
  await pagina.waitForTimeout(300);
  await irPara(pagina, { tipo: 'jogar' });
  await botao('De brancas').click();
  await tua();
  // Ao mudar de ecrã, a app ignora os toques por um instante, para um toque duplo não mexer uma peça.
  await pagina.waitForFunction(() => getComputedStyle(document.querySelector('.tabuleiro')!).pointerEvents !== 'none');
  for (const [i, uci] of MINHAS.entries()) {
    await jogar(pagina, uci);
    await haver(2 * i + 1);
    // O treinador avisa: joga-se assim mesmo.
    if (uci === A_MA) await botao('Jogar assim').click();
    await haver(2 * i + 2);
    await tua();
  }
  await botao('Desistir e ver o resumo').click();
  await pagina.locator('.resumo-da-partida .medidor').first().waitFor({ timeout: 60_000 });
  await pagina.waitForTimeout(400);
  await capturar('bot-resumo');

  assert.match(await pagina.locator('.resumo-da-partida').innerText(), /Não se compara com a do Chess.com/);
  // O bot joga sozinho a última: conto as minhas no resumo.
  const minhas = await pagina.locator('.de-quem:visible .grupo-de-jogadas strong').allInnerTexts();
  assert.equal(minhas.map(Number).reduce((a: number, b: number) => a + b, 0), MINHAS.length, 'cada jogada conta uma vez');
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
}

const site = await servir('dist');
const navegador = await chromium.launch();
// Se um falhar, o outro acaba na mesma: assim vê-se se é dos dois.
const resultados = await Promise.allSettled([
  ensaiar('pc', { viewport: { width: 1280, height: 800 } }, site.url),
  ensaiar('telemovel', { ...devices['iPhone 13'], defaultBrowserType: undefined }, site.url),
]);
await navegador.close();
site.fechar();
for (const r of resultados) if (r.status === 'rejected') console.error(r.reason);
process.exit(resultados.some((r) => r.status === 'rejected') ? 1 : 0);
