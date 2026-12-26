/**
 * Confirma no navegador, a jogar contra o bot e a rever uma partida, que nada salta: a barra mexe-se uma vez por
 * jogada e não se apaga, a lista só cria a jogada nova, os botões ficam no sítio e a página não desliza sozinha. Com
 * "reduzir movimento", não pode haver nenhuma animação. Precisa do Playwright e de `npm run build` feito antes.
 *   npm run movimento [-- pasta para as capturas]
 */
import assert from 'node:assert/strict';
import { chromium, CHAVE_DAS_PARTIDAS, devices, escolherNivel, irPara, jogar, PARTIDA_DE_ENSAIO, PARTIDA_REVISTA, servir } from './ensaio.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- As páginas são do Playwright, que não tem tipos aqui. */
const [capturas] = process.argv.slice(2);
const PLANO = ['e2e4', 'd2d4', 'g1f3', 'b1c3', 'f1e2', 'c1f4', 'h2h4', 'a2a4', 'h4h5', 'a4a5', 'g2g3', 'b2b3'];
const JOGADAS = 6;
/** Uma imagem de atraso entre o estilo mudar e o que se mede. */
const ERRO_PX = 1;

/** Corre na página: aponta tudo o que se mexe até ao fim do ensaio. */
function vigiar(): void {
  const visto = { arranques: 0, botoes: 0, apagada: 0, animacoes: new Set<string>(), numero: '', numeros: 0 };
  Object.assign(window, { visto });
  addEventListener('transitionrun', (e) => {
    if ((e.target as Element).matches('.tua') && (e as TransitionEvent).propertyName === 'transform') visto.arranques++;
  }, true);
  new MutationObserver((mudancas) => {
    for (const { addedNodes, target } of mudancas) {
      if (!(target as Element).closest?.('.jogadas')) continue;
      for (const no of addedNodes) if (no instanceof Element) visto.botoes += no.matches('button') ? 1 : no.querySelectorAll('button').length;
    }
  }).observe(document.body, { childList: true, subtree: true });
  const passo = () => {
    const texto = document.querySelector('.valor strong')?.textContent ?? '';
    if (texto !== visto.numero) visto.numeros++;
    visto.numero = texto;
    if (document.querySelector('.vantagem.sem-valor')) visto.apagada++;
    for (const a of document.getAnimations()) {
      const alvo = (a.effect as KeyframeEffect).target;
      visto.animacoes.add(`${alvo?.className.toString()} ${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? ''}`);
    }
    if (document.querySelector('.tabuleiro piece.anim')) visto.animacoes.add('peça');
    requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

async function ensaiar(nome: string, opcoes: Record<string, unknown>, url: string): Promise<void> {
  const parado = opcoes['reducedMotion'] === 'reduce';
  const contexto = await navegador.newContext({ ...opcoes, serviceWorkers: 'block' });
  const pagina = await contexto.newPage();
  pagina.setDefaultTimeout(60_000);
  const falhas: string[] = [];
  pagina.on('pageerror', (e: Error) => falhas.push(e.message));
  const capturar = async (qual: string) => capturas && (await pagina.screenshot({ path: `${capturas}/${nome}-${qual}.png` }));
  const botao = (texto: string | RegExp) => pagina.locator('button:visible', { hasText: texto }).first();
  const visto = () => pagina.evaluate(() => ({ ...(window as any).visto, animacoes: [...(window as any).visto.animacoes] }));
  const quantas = () => pagina.locator('.jogadas button').count() as Promise<number>;
  /** Onde estão as setas, na página, e os botões de baixo, no ecrã: é aí que o dedo os procura. */
  const sitios = () =>
    pagina.evaluate(() => {
      const topo = (s: string) => document.querySelector(s)!.getBoundingClientRect().top;
      return [topo('.navegacao') + scrollY, topo('.barra .botoes')].map(Math.round);
    });

  await pagina.goto(url);
  await escolherNivel(pagina);
  await pagina.evaluate(
    ([chave, dados]: [string, string]) => localStorage.setItem(chave, dados),
    [CHAVE_DAS_PARTIDAS, JSON.stringify({ versao: 1, nome: '', partidas: [PARTIDA_DE_ENSAIO, PARTIDA_REVISTA] })],
  );
  await pagina.reload();
  await pagina.waitForTimeout(400);

  // 1. Contra o bot, com o motor a sério.
  await irPara(pagina, { tipo: 'jogar' });
  await botao('De brancas').click();
  const tua = () => pagina.locator('.mensagem:visible', { hasText: /tua vez|Boa sorte/ }).waitFor();
  await tua();
  await pagina.waitForTimeout(2500); // O motor arranca.
  await pagina.evaluate(vigiar);
  const antes = await quantas();
  const setasNoComeco = await sitios();
  const plano = [...PLANO];
  for (let feitas = 0; feitas < JOGADAS && plano.length > 0; ) {
    const n = await quantas();
    await jogar(pagina, plano.shift()!);
    await pagina.waitForTimeout(250);
    if ((await quantas()) === n) continue;
    feitas++;
    await Promise.race([tua(), botao('Jogar assim').waitFor()]);
    await pagina.waitForTimeout(1200);
    if (await botao('Jogar assim').isVisible()) await botao('Jogar assim').click();
    await tua();
    await pagina.waitForTimeout(900);
  }
  const doJogo = await visto();
  const novas = (await quantas()) - antes;
  console.log(`${nome}: ${novas} jogadas, ${doJogo.arranques} movimentos da barra, ${doJogo.botoes} botões criados.`);
  assert.ok(novas >= 6, 'poucas jogadas para se ver alguma coisa');
  assert.equal(doJogo.botoes, novas, 'a lista só cria a jogada nova');
  assert.equal(doJogo.apagada, 0, 'a barra não se apaga');
  if (parado) assert.deepEqual(doJogo.animacoes, [], 'com "reduzir movimento", nada se anima');
  else {
    assert.ok(doJogo.arranques > 0 && doJogo.arranques <= novas, `a barra mexeu-se ${doJogo.arranques} vezes em ${novas} jogadas`);
    assert.ok(doJogo.numeros > doJogo.arranques * 2, `o número acompanha a barra: ${doJogo.numeros} valores`);
    assert.ok(doJogo.animacoes.some((a: string) => a.endsWith('transform')), 'a barra anima-se');
  }
  assert.match(await pagina.locator('.vantagem').getAttribute('aria-label'), /^Vantagem: [^–]+, ./);
  if (nome.startsWith('pc')) assert.deepEqual(await sitios(), setasNoComeco, 'as setas e os botões não saíram do sítio');
  await capturar('bot');

  // 2. O teclado: anda-se na lista sem a página se mexer nem se perder o foco.
  const alto = await pagina.evaluate(() => scrollY);
  const seta = pagina.locator('.navegacao button').nth(1);
  await seta.focus();
  const total = await quantas();
  const { numeros } = await visto();
  for (let i = 0; i < total; i++) await pagina.keyboard.press('ArrowLeft');
  assert.ok((await visto()).numeros - numeros <= total + 20, 'com as setas depressa, o número não conta');
  for (let i = 0; i < 3; i++) await pagina.keyboard.press('ArrowRight');
  await pagina.waitForTimeout(100);
  assert.equal(await pagina.evaluate(() => scrollY), alto, 'a página não desliza com as setas');
  const atual = pagina.locator('.jogadas [aria-current]');
  assert.equal(await atual.count(), 1);
  assert.equal(await pagina.evaluate(() => [...document.querySelectorAll('.jogadas button')].findIndex((b) => b.hasAttribute('aria-current'))), 2, 'a 3.ª jogada é a atual');
  const dentro = await pagina.evaluate(() => {
    const [a, l] = ['.jogadas [aria-current]', '.jogadas'].map((s) => document.querySelector(s)!.getBoundingClientRect());
    return a!.left >= l!.left - 1 && a!.right <= l!.right + 1 && a!.top >= l!.top - 1 && a!.bottom <= l!.bottom + 1;
  });
  assert.ok(dentro, 'a jogada atual está à vista dentro da lista');
  assert.ok(await pagina.evaluate(() => document.activeElement !== document.body), 'o teclado não perdeu o sítio');

  // 3. Rever: os erros por resolver não se denunciam, e o "Porquê?" não empurra os botões.
  await irPara(pagina, { tipo: 'partida', id: PARTIDA_DE_ENSAIO.id });
  await botao('Rever o meu erro').click();
  await pagina.waitForTimeout(500);
  assert.equal(await pagina.locator('.jogadas .sinal').count(), 0, 'um erro por resolver não leva ícone');
  const semPorque = await sitios();
  await botao(/^Mostrar$/).click();
  await pagina.locator('.porque .escolhas button', { hasText: 'O que podia acontecer' }).first().waitFor();
  await pagina.waitForTimeout(400);
  assert.ok(Math.abs((await sitios())[0]! - semPorque[0]!) <= ERRO_PX, 'as setas ficam no sítio com o "Porquê?" aberto');
  assert.ok(Math.abs((await sitios())[1]! - semPorque[1]!) <= ERRO_PX, `os botões de baixo ficam no sítio: ${semPorque[1]} → ${(await sitios())[1]}`);
  await capturar('porque');
  const altura = await pagina.evaluate(() => scrollY);
  await botao('O que podia acontecer').click();
  await pagina.waitForTimeout(500);
  if (nome.startsWith('pc')) assert.deepEqual([...(await sitios()), await pagina.evaluate(() => scrollY)], [...semPorque, altura], 'a ver a sequência, nada muda de sítio');

  // 4. A partida já revista: os ícones estão lá, e têm nome.
  await irPara(pagina, { tipo: 'partida', id: PARTIDA_REVISTA.id });
  await botao('Ver a partida toda').click();
  await pagina.locator('.jogadas .sinal').first().waitFor();
  assert.match((await pagina.locator('.jogadas button:has(.sinal)').first().textContent()) ?? '', /, (Imprecis|Erro|Oportunidade)/i);
  await capturar('fim');
  const { animacoes } = await visto();
  if (parado) assert.deepEqual(animacoes, [], 'com "reduzir movimento", nada se anima');
  assert.deepEqual(falhas, []);
  await contexto.close();
}

const site = await servir('dist');
const navegador = await chromium.launch();
try {
  await Promise.all([
    ensaiar('pc', { viewport: { width: 1280, height: 800 } }, site.url),
    ensaiar('pc-baixo', { viewport: { width: 1366, height: 657 } }, site.url),
    ensaiar('telemovel', devices['iPhone 13'], site.url),
    ensaiar('pc-parado', { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }, site.url),
  ]);
  console.log('Movimento: tudo certo.');
} finally {
  await navegador.close();
  site.fechar();
}
