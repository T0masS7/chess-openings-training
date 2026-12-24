/**
 * Experimenta as armadilhas no navegador, com o motor: o grupo de uma abertura, "Escapar" (jogar do lado de quem
 * cai) e "Perigos para ti". Falha se a resposta aparecer antes de tempo ou se uma jogada boa não for aceite.
 * Uso: npm run build && npm run armadilhas [pasta das capturas]
 */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium, devices, escolherNivel, irPara, jogar, servir, sinaisNoTabuleiro } from './ensaio.ts';

const capturas = process.argv[2];
const site = await servir(fileURLToPath(new URL('../dist', import.meta.url)));
const navegador = await chromium.launch();

async function ensaiar(nome: string, opcoes: object): Promise<void> {
  const contexto = await navegador.newContext({ ...opcoes, serviceWorkers: 'block' });
  contexto.setDefaultTimeout(15000);
  const pagina = await contexto.newPage();
  const falhas: string[] = [];
  pagina.on('pageerror', (e: Error) => falhas.push(e.message));
  const botao = (texto: string | RegExp) => pagina.locator('button:visible', { hasText: texto });
  // Mais depressa do que isto, a app julga que é um toque duplo e não liga.
  const tocar = async (texto: string | RegExp) => (await pagina.waitForTimeout(380), await botao(texto).click());
  const capturar = (qual: string) => capturas && pagina.screenshot({ path: `${capturas}/${nome}-${qual}.png` });
  const mensagem = () => pagina.locator('.mensagem').innerText() as Promise<string>;
  const espera = (texto: string) => pagina.locator('.mensagem', { hasText: texto }).waitFor();
  const ver = async (texto: string) => assert.ok((await pagina.locator('main').innerText()).includes(texto), `falta "${texto}"`);

  await pagina.goto(site.url);
  await escolherNivel(pagina);

  // 1. No nível 400 veem-se as quatro armadilhas da Caro-Kann, com o nível e com quantos caem.
  await irPara(pagina, { tipo: 'abertura', origem: { abertura: 'Caro-Kann' } });
  await ver('Perigos para ti');
  await pagina.locator('h2', { hasText: 'Perigos para ti' }).scrollIntoViewIfNeeded();
  await capturar('abertura');
  await irPara(pagina, { tipo: 'variante', origem: { abertura: 'Caro-Kann', variante: 'Armadilhas' } });
  assert.equal(await botao(/^Escapar$/).count(), 4);
  await ver('Em cada 100 que chegam aqui, 92 caem.');
  await ver('Nível 1000');
  await capturar('armadilhas');

  // 2. Escapar: a jogada má só se vê depois de responder.
  await pagina.waitForTimeout(380);
  await pagina.locator('.item, .cartao', { hasText: 'Exchange 6.O-O' }).locator('button', { hasText: 'Escapar' }).click();
  await espera('Agora estás do outro lado: jogas de brancas.');
  assert.deepEqual(await sinaisNoTabuleiro(pagina), [], 'o tabuleiro não pode dizer onde está a armadilha');
  await capturar('escapar-antes');
  await tocar(/^Pista$/);
  const pista = pagina.locator('.pista:visible');
  await pista.waitFor();
  await jogar(pagina, 'e1g1');
  await espera('Caíste na armadilha!');
  await tocar(/^Tentar outra vez$/);
  await espera('jogas de brancas');
  assert.equal(await pista.count(), 1, 'a pista que pediste tem de ficar à vista');
  // A mensagem cresce e empurra o tabuleiro: o toque tem de acertar na mesma na casa.
  await jogar(pagina, 'a1a1');
  await pagina.evaluate(() => void ((document.querySelector('.mensagem') as HTMLElement).style.paddingBottom = '70px'));
  await jogar(pagina, 'c2c3');
  await espera('Isso mesmo!');
  await botao('O que podia acontecer').waitFor();
  await ver('Em cada 100 que chegam aqui, 16 caem.');
  await capturar('escapar-depois');
  await tocar(/^Acabar$/);
  assert.equal(await botao(/^Escapar$/).count(), 4, 'devia voltar às armadilhas');

  // 3. Perigos: primeiro o aviso com o castigo, e só depois a pergunta.
  await irPara(pagina, { tipo: 'abertura', origem: { abertura: 'Caro-Kann' } });
  await tocar('Ver 2 perigos');
  await espera('Cuidado: aqui, e6 perde.');
  await botao('O que podia acontecer').waitFor();
  await pagina.waitForTimeout(300);
  const setas = await sinaisNoTabuleiro(pagina);
  assert.ok(setas.some((s) => s.startsWith('g2 g4 castigo')), `falta g4 a vermelho: ${setas.join(' | ')}`);
  assert.ok(!setas.some((s) => s.includes('melhor')), `a resposta apareceu antes de tempo: ${setas.join(' | ')}`);
  await capturar('perigo-aviso');
  await tocar(/^Agora tu$/);
  await jogar(pagina, 'h7h5');
  await espera('Isso mesmo!');
  await capturar('perigo-certo');
  await tocar(/^Seguinte$/);
  await espera('Cuidado: aqui, Cd7 perde.');
  await tocar(/^Agora tu$/);
  await jogar(pagina, 'b8d7');
  await espera('Essa é a que perde.');
  await tocar(/^Mostrar$/);
  await espera('Aqui está a resposta.');
  await tocar(/^Acabar$/);
  await ver('Viste 2 perigos e acertaste 1 à primeira.');

  // 4. Uma linha com armadilha diz quantos caem e o que fazer se ele não cair.
  await irPara(pagina, { tipo: 'variante', origem: { abertura: 'Sistema London', variante: 'Armadilhas' } });
  await tocar(/^Ver$/);
  await pagina.locator('button[aria-label="Última jogada"], button[title="Última jogada"]').first().click();
  await ver('E se ele não cair?');
  await ver('69 caem (abaixo de 1200, segundo a fonte)');
  await capturar('fim-da-linha');

  assert.deepEqual(falhas, [], await mensagem().catch(() => ''));
  await contexto.close();
  console.log(`${nome}: certo`);
}

await Promise.all([
  ensaiar('pc', { viewport: { width: 1280, height: 800 } }),
  ensaiar('telemovel', { ...devices['iPhone 13'], defaultBrowserType: undefined }),
]);
await navegador.close();
site.fechar();
