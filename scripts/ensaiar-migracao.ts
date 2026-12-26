/**
 * Abre uma versão antiga, usa-a, publica a nova por cima no mesmo endereço e confirma que nada se perde: o progresso,
 * as partidas, um separador antigo esquecido aberto e a app sem internet. No PC e no telemóvel, ao mesmo tempo.
 *   npm run migracao -- pasta-da-antiga dados-do-aparelho.json [pasta-da-nova]
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, devices, irPara, jogarQualquer, servir } from './ensaio.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- As páginas são do Playwright, que não tem tipos aqui. */
const [antiga, ficheiro, nova = 'dist'] = process.argv.slice(2);
if (!antiga || !ficheiro) throw new Error('Faltam a pasta da versão antiga e os dados do aparelho.');
const aparelho: Record<string, string> = JSON.parse(readFileSync(ficheiro, 'utf8'));
const { version: versaoNova } = JSON.parse(readFileSync('package.json', 'utf8'));
const PROGRESSO = 'treino-de-aberturas';
const PARTIDAS = 'treino-de-aberturas.partidas';

/** Mais uma partida por analisar, para experimentar o motor sem internet. */
const guardadas = JSON.parse(aparelho[PARTIDAS]!);
const { analise: _, ...porAnalisar } = guardadas.partidas[0];
guardadas.partidas.push({ ...porAnalisar, id: 'semrede', quando: porAnalisar.quando - 1000 });
aparelho[PARTIDAS] = JSON.stringify(guardadas);

interface Guardado {
  linhas: Record<string, { vezes: number }>;
  errosDasPartidas?: unknown[];
  dias?: unknown;
  recordes?: Record<string, number>;
}
const lerTudo = (pagina: any): Promise<{ progresso: Guardado; partidas: { id: string; analise?: unknown }[] }> =>
  pagina.evaluate(
    ([a, b]: string[]) => ({ progresso: JSON.parse(localStorage[a!]), partidas: JSON.parse(localStorage[b!]).partidas }),
    [PROGRESSO, PARTIDAS],
  );

/** Uma mudança qualquer, para a app gravar o progresso. */
async function mudarAForca(pagina: any): Promise<void> {
  await irPara(pagina, { tipo: 'jogar' });
  await pagina.getByLabel('Força do bot').first().evaluate((e: any) => {
    e.value = e.value === e.min ? e.max : e.min;
    for (const que of ['input', 'change']) e.dispatchEvent(new Event(que, { bubbles: true }));
  });
}

async function ensaiar(nome: string, opcoes: Record<string, unknown>): Promise<void> {
  // Cada aparelho tem o seu site: a publicação de um não mexe no outro.
  const site = await servir(antiga!);
  const contexto = await navegador.newContext(opcoes);
  contexto.setDefaultTimeout(45_000);
  const falhas: string[] = [];
  const abrir = async () => {
    const pagina = await contexto.newPage();
    pagina.on('pageerror', (e: Error) => falhas.push(e.message));
    await pagina.goto(site.url);
    return pagina;
  };
  const versaoDe = async (pagina: any): Promise<string> => {
    await irPara(pagina, { tipo: 'definicoes' });
    return (await pagina.locator('main').innerText()).match(/\d+\.\d+\.\d+/)?.[0] ?? '';
  };

  // 1. A versão antiga, com os dados que ela mesma gravou.
  const velha = await abrir();
  await velha.evaluate((dados: Record<string, string>) => Object.assign(localStorage, dados), aparelho);
  await velha.reload();
  await velha.evaluate(() => navigator.serviceWorker.ready);
  const versaoVelha = await versaoDe(velha);
  assert.notEqual(versaoVelha, versaoNova);
  const antes = await lerTudo(velha);

  // 2. Publica-se a nova. Quem abrir a app fica com ela à segunda vez.
  site.publicar(nova);
  const pagina = await abrir();
  for (let vez = 0; vez < 10 && (await versaoDe(pagina)) !== versaoNova; vez++) {
    await pagina.waitForTimeout(800);
    await pagina.reload();
  }
  assert.equal(await versaoDe(pagina), versaoNova, 'a versão nova entrou');
  const iguais = async (quando: string) => {
    const agora = await lerTudo(pagina);
    for (const [id, linha] of Object.entries(antes.progresso.linhas)) {
      assert.ok((agora.progresso.linhas[id]?.vezes ?? -1) >= linha.vezes, `${quando}: perdeu-se a linha ${id}`);
    }
    assert.ok((agora.progresso.errosDasPartidas?.length ?? 0) >= (antes.progresso.errosDasPartidas?.length ?? 0), `${quando}: perderam-se erros`);
    for (const p of antes.partidas) {
      const cá = agora.partidas.find((outra) => outra.id === p.id);
      assert.ok(cá && Boolean(cá.analise) >= Boolean(p.analise), `${quando}: perdeu-se a partida ${p.id}`);
    }
  };
  await iguais('na versão nova');

  // 3. Todos os ecrãs abrem com os dados antigos.
  const verTudo = async () => {
    for (const tipo of ['inicio', 'aberturas', 'praticar', 'erros', 'puzzles', 'perigo', 'finais', 'jogar', 'partidas', 'progresso', 'nivel', 'definicoes', 'castigar', 'comer', 'seguras', 'ganhos', 'contra', 'contra-jogar']) {
      await irPara(pagina, { tipo, ...(tipo === 'contra-jogar' && { id: 'surpresa' }) });
      assert.ok((await pagina.locator('main, body > *').first().innerText()).trim().length > 0, `${tipo} abriu vazio`);
    }
    for (const { id } of antes.partidas) {
      await irPara(pagina, { tipo: 'partida', id });
      await pagina.locator('.mensagem:visible, .vista-do-resumo .tabela-das-jogadas:visible').first().waitFor();
      if ((await pagina.locator('.no-resumo').count()) === 0) continue;
      // Uma partida analisada por outra versão abre no resumo, com as contas de agora e sem nada em falta.
      assert.doesNotMatch(await pagina.locator('main').innerText(), /NaN|undefined|null|Infinity/, `o resumo da partida ${id}`);
      await pagina.waitForTimeout(400);
      await pagina.locator('.barra button:visible', { hasText: /^Ver a partida toda$/ }).click();
      await pagina.locator('.mensagem:visible').first().waitFor();
    }
  };
  await verTudo();

  const analisar = async (id: string) => {
    await irPara(pagina, { tipo: 'partidas' });
    await irPara(pagina, { tipo: 'partida', id });
    await pagina.waitForFunction(
      ([chave, qual]: string[]) => JSON.parse(localStorage[chave!]).partidas.find((p: { id: string }) => p.id === qual)?.analise,
      [PARTIDAS, id],
      { timeout: 90_000 },
    );
  };
  await analisar(porAnalisar.id);

  // Uma partida contra uma abertura: a versão antiga não conhece o registo dela.
  await irPara(pagina, { tipo: 'contra-jogar', origem: { abertura: 'Caro-Kann' } });
  await pagina.locator('button:visible', { hasText: /^Começar$/ }).click();
  await pagina.waitForTimeout(400);
  const acabou = () => pagina.locator('.no-resumo, .barra button:visible:text("Outra vez")').first().isVisible();
  for (let i = 0; i < 5 && !(await acabou()); i++) {
    // Com o bot a pensar, a jogada não contava, e só se pode desistir depois de cinco.
    await pagina.locator('.mensagem:visible', { hasText: /tua vez|Boa sorte/ }).first().waitFor();
    assert.ok(await jogarQualquer(pagina), 'não consegui fazer nenhuma jogada');
    await pagina.locator('.mensagem:visible', { hasText: /tua vez|Xeque-mate|Empate/ }).first().waitFor();
  }
  if (!(await acabou())) await pagina.locator('.saidas button', { hasText: 'Desistir' }).click();
  const doContra = ({ progresso }: { progresso: Guardado }) => Object.entries(progresso.recordes ?? {}).filter(([nome]) => nome.startsWith('contra-'));
  assert.ok(doContra(await lerTudo(pagina)).length > 0, 'a partida contra a abertura contou');

  // 4. O separador antigo, esquecido aberto, grava por cima. O que é novo tem de voltar.
  const semAntiga = await lerTudo(pagina);
  // Compara-se o texto todo: a 7.0 e a 7.1 guardam no mesmo formato, e `gravadoPela` é igual nas duas.
  const oGuardado = (): Promise<string> => velha.evaluate((chave: string) => localStorage[chave], PROGRESSO);
  const antesDaAntiga = await oGuardado();
  await mudarAForca(velha);
  assert.notEqual(await oGuardado(), antesDaAntiga, 'o separador antigo gravou por cima');
  await pagina.reload();
  await iguais('depois do separador antigo');
  await mudarAForca(pagina);
  const depois = await lerTudo(pagina);
  assert.deepEqual(depois.progresso.dias, semAntiga.progresso.dias, 'os tipos de erro de cada dia voltaram');
  assert.deepEqual(doContra(depois), doContra(semAntiga), 'as vezes que treinaste contra cada abertura voltaram');
  assert.deepEqual(Object.keys(depois.progresso.linhas).sort(), Object.keys(semAntiga.progresso.linhas).sort());

  // 5. Sem internet: a app abre, e o motor também (está na revisão de uma partida por analisar).
  await velha.close();
  await contexto.setOffline(true);
  site.fechar();
  await pagina.reload();
  assert.equal(await versaoDe(pagina), versaoNova);
  await verTudo();
  await analisar('semrede');
  // O adversário realista também joga sem internet: de pretas, ele abre com uma jogada do livro.
  await irPara(pagina, { tipo: 'jogar', id: 'realista' });
  await pagina.waitForTimeout(400);
  await pagina.locator('button:visible', { hasText: 'De pretas' }).click();
  await pagina.locator('.mensagem:visible', { hasText: 'É a tua vez' }).first().waitFor();
  await iguais('sem internet');
  assert.deepEqual(falhas, []);
  await contexto.close();
  console.log(`${nome}: da ${versaoVelha} para a ${versaoNova} sem perder nada, também sem internet.`);
}

const navegador = await chromium.launch();
const resultados = await Promise.allSettled([
  ensaiar('pc', { viewport: { width: 1280, height: 800 } }),
  ensaiar('telemovel', { ...devices['iPhone 13'], defaultBrowserType: undefined }),
]);
await navegador.close();
for (const r of resultados) if (r.status === 'rejected') console.error(r.reason);
process.exit(resultados.some((r) => r.status === 'rejected') ? 1 : 0);
