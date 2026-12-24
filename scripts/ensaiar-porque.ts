/**
 * Experimenta o painel "Porquê?" no navegador, a sério e com o motor: nos erros guardados, na revisão, numa linha
 * e contra o bot. Falha se as setas, o motivo ou a sequência não aparecerem.
 * Uso: npm run build && npm run porque [pasta das capturas]
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { CHAVE_DAS_PARTIDAS, chromium, devices, escolherNivel, irPara, jogar, PARTIDA_DE_ENSAIO, servir, sinaisNoTabuleiro } from './ensaio.ts';

const TESTE = { fen: 'rn2kbnr/pp2pppp/8/5b2/3q4/2N2P2/PP1PN1PP/R1BQKB1R b KQkq - 0 1', jogada: 'd4d3' };
/** As linhas da Caro-Kann já aprendidas: por aprender, a app mostrava-as antes de as treinar. */
const CARO = new URL('../aberturas/caro-kann.pgn', import.meta.url);
const SABIDAS = Object.fromEntries(
  lerAbertura(readFileSync(CARO, 'utf8'), 'caro-kann.pgn').map(({ id, jogadas }) => [
    id,
    { vezes: 1, erros: 0, ajudas: 0, seguidas: 1, dificuldade: 0.3, ate: jogadas.length },
  ]),
);
const capturas = process.argv[2];
const site = await servir(fileURLToPath(new URL('../dist', import.meta.url)));
const navegador = await chromium.launch();

async function ensaiar(nome: string, opcoes: object): Promise<void> {
  const contexto = await navegador.newContext({ ...opcoes, serviceWorkers: 'block' });
  contexto.setDefaultTimeout(20000);
  const pagina = await contexto.newPage();
  const falhas: string[] = [];
  pagina.on('pageerror', (e: Error) => falhas.push(e.message));
  const botao = (texto: string | RegExp) => {
    const qual = pagina.locator('button:visible', { hasText: texto });
    // Mais depressa do que isto, a app julga que é um toque duplo e não liga.
    return { click: async () => (await pagina.waitForTimeout(380), await qual.click()), waitFor: () => qual.waitFor() };
  };
  const capturar = (qual: string) => capturas && pagina.screenshot({ path: `${capturas}/${nome}-${qual}.png` });
  /** As contas estão feitas quando já se pode ver a sequência do adversário. */
  const pronto = () =>
    pagina.locator('.porque .escolhas button', { hasText: 'O que podia acontecer' }).first().waitFor().catch(async (e: Error) => {
      await capturar('falhou');
      throw new Error(`${e.message}\n${falhas.join('\n')}\n${await pagina.locator('main').innerText()}`);
    });

  await pagina.goto(site.url);
  await escolherNivel(pagina);
  await pagina.evaluate(
    ([erro, chave, partidas, sabidas]: string[]) => {
      const dados = JSON.parse(localStorage.getItem('treino-de-aberturas')!) as Record<string, unknown>;
      dados['errosDasPartidas'] = [{ ...(JSON.parse(erro!) as object), seguidos: 0, volta: 0 }];
      dados['linhas'] = JSON.parse(sabidas!);
      localStorage.setItem('treino-de-aberturas', JSON.stringify(dados));
      localStorage.setItem(chave!, partidas!);
    },
    [
      ...[JSON.stringify(TESTE), CHAVE_DAS_PARTIDAS, JSON.stringify({ versao: 1, nome: '', partidas: [PARTIDA_DE_ENSAIO] })],
      JSON.stringify(SABIDAS),
    ],
  );
  await pagina.reload();
  await pagina.waitForTimeout(400);

  // 1. "Os meus erros": primeiro só o sinal; a resposta vem com "Mostrar".
  await irPara(pagina, { tipo: 'erros' });
  assert.deepEqual(await sinaisNoTabuleiro(pagina), ['d3 custom'], 'antes de tentar só se vê o sinal');
  await capturar('erros-antes');
  await botao(/^Mostrar$/).click();
  await pronto();
  await pagina.waitForTimeout(300);
  const setas = await sinaisNoTabuleiro(pagina);
  assert.ok(setas.some((s) => s.startsWith('e2 g3 castigo')), `falta Cg3 a vermelho: ${setas.join(' | ')}`);
  assert.ok(setas.some((s) => s.startsWith('d4 b6 melhor')), `falta Db6 a verde: ${setas.join(' | ')}`);
  assert.match(await pagina.locator('.porque .castigo').innerText(), /ataque à descoberta/);
  await capturar('erros-depois');
  await botao('O que podia acontecer').click();
  assert.match(await pagina.locator('.porque .nota').last().innerText(), /^Jogada 1 de [4-9]: Cg3$/);
  await pagina.keyboard.press('ArrowRight');
  assert.match(await pagina.locator('.porque .nota').last().innerText(), /^Jogada 2 de/);
  await pagina.waitForTimeout(400);
  await capturar('erros-sequencia');
  await botao(/^Voltar$/).click();
  await botao('O que era melhor').click();
  assert.match(await pagina.locator('.porque .nota').last().innerText(), /^Jogada 1 de [4-9]: Db6$/);
  await botao(/^Voltar$/).click();

  // 2. A revisão de uma partida. As sequências ficam guardadas.
  await irPara(pagina, { tipo: 'partida', id: PARTIDA_DE_ENSAIO.id });
  await botao('Ver os meus erros').click();
  await capturar('rever-antes');
  await botao(/^Mostrar$/).click();
  await pronto();
  await pagina.waitForTimeout(300);
  await capturar('rever-depois');
  const guardadas = await pagina.evaluate((chave: string) => localStorage.getItem(chave), CHAVE_DAS_PARTIDAS);
  assert.match(guardadas, /"sequencias":\{"\d+":"/, 'as sequências ficam guardadas');

  // 3. Uma linha: a meio, o painel não pode dizer qual era a melhor.
  await irPara(pagina, { tipo: 'treino', origem: { abertura: 'Caro-Kann' } });
  await pagina.locator('.mensagem', { hasText: 'O bot jogou' }).waitFor();
  await jogar(pagina, 'g7g5');
  await botao(/^Mostrar$/).click();
  await pronto();
  assert.equal(await pagina.locator('.porque .melhor').count(), 0, 'numa linha, a meio, não se diz a melhor');
  await capturar('linha');
  await botao('Repetir').click();
  assert.equal(await pagina.locator('.porque:visible').count(), 0);
  // Sem "Mostrar": depois de acertar, o bot espera.
  await jogar(pagina, 'g7g5');
  await botao(/^Mostrar$/).waitFor();
  await botao('Repetir').click();
  await jogar(pagina, 'c7c6');
  await botao('Continuar').click();
  await pagina.locator('.mensagem', { hasText: 'O bot jogou' }).waitFor();
  await capturar('linha-segue');

  assert.deepEqual(falhas, []);
  await contexto.close();
  console.log(`${nome}: certo.`);
}

try {
  await Promise.all([
    ensaiar('pc', { viewport: { width: 1280, height: 800 } }),
    ensaiar('telemovel', devices['iPhone 13']),
  ]);
} finally {
  await navegador.close();
  site.fechar();
}
