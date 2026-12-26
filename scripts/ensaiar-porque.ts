/**
 * Experimenta o painel "Porquê?" no navegador, a sério e com o motor: nos erros guardados, na revisão, numa linha, nas
 * jogadas dele, e a meio de uma partida contra o bot. Falha se as setas, o motivo ou a sequência não aparecerem.
 * Uso: npm run build && npm run porque [pasta das capturas]
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { botDeRespostas, CHAVE_DAS_PARTIDAS, chromium, devices, escolherNivel, irPara, jogar, PARTIDA_COM_SAIDA, PARTIDA_DE_ENSAIO, PARTIDA_QUE_FUGIU, servir, sinaisNoTabuleiro } from './ensaio.ts';

const TESTE = { fen: 'rn2kbnr/pp2pppp/8/5b2/3q4/2N2P2/PP1PN1PP/R1BQKB1R b KQkq - 0 1', jogada: 'd4d3' };
/** As linhas da Caro-Kann já aprendidas: por aprender, a app mostrava-as antes de as treinar. */
const CARO = new URL('../aberturas/caro-kann.pgn', import.meta.url);
const SABIDAS = Object.fromEntries(
  lerAbertura(readFileSync(CARO, 'utf8'), 'caro-kann.pgn').map(({ id, jogadas }) => [
    id,
    { vezes: 1, erros: 0, ajudas: 0, seguidas: 1, dificuldade: 0.3, ate: jogadas.length },
  ]),
);
/** Contra o bot: a 5.ª jogada dá um bispo. */
const CONTRA_O_BOT = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 d7d6 c1h6 g7h6 e1g1 f8g7';
const capturas = process.argv[2];
const site = await servir(fileURLToPath(new URL('../dist', import.meta.url)));
const navegador = await chromium.launch();

async function ensaiar(nome: string, opcoes: object): Promise<void> {
  const contexto = await navegador.newContext({ ...opcoes, serviceWorkers: 'block' });
  contexto.setDefaultTimeout(20000);
  await botDeRespostas(contexto, [['brancas', CONTRA_O_BOT]], 2500);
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
      ...[JSON.stringify(TESTE), CHAVE_DAS_PARTIDAS, JSON.stringify({ versao: 1, nome: '', partidas: [PARTIDA_COM_SAIDA, PARTIDA_DE_ENSAIO, PARTIDA_QUE_FUGIU] })],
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
  await botao('Rever o meu erro').click();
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

  // 4. Na partida toda, tocar numa jogada explica-a, tua ou dele. Com as setas só se anda.
  await irPara(pagina, { tipo: 'partida', id: PARTIDA_QUE_FUGIU.id });
  await botao('Ver a partida toda').click();
  const jogada = (n: number) => pagina.locator('.jogadas button').nth(n - 1);
  const frases = () => pagina.locator('.porque .frases').innerText();
  await jogada(4).click();
  await pagina.locator('.porque .escolhas button', { hasText: 'Como se castiga' }).waitFor();
  await pagina.waitForTimeout(400);
  assert.match(await frases(), /Porque é que Cf6 não era boa\?[^]*Dxe5[^]*Melhor era Cc6/);
  const dele = await sinaisNoTabuleiro(pagina);
  assert.ok(dele.some((s) => s.startsWith('b8 c6 melhor')) && dele.some((s) => s.startsWith('h5 e5 castigo')), `faltam as setas da jogada dele: ${dele.join(' | ')}`);
  assert.match(await pagina.locator('.porque .nota').first().innerText(), /^A vantagem dele passava de/);
  await capturar('jogada-dele');
  await pagina.keyboard.press('ArrowRight');
  assert.equal(await pagina.locator('.porque:visible').count(), 0, 'com as setas, a explicação sai');
  await botao(/^Porquê\?$/).waitFor();
  await jogada(1).click();
  await pagina.locator('.porque:visible').waitFor();
  assert.match(await frases(), /e4 (era a melhor jogada|é a jogada da tua linha)/);
  assert.ok(!(await sinaisNoTabuleiro(pagina)).some((s) => /castigo|melhor/.test(s)), 'na melhor jogada não há setas');
  await capturar('jogada-boa');
  await pagina.waitForTimeout(400);
  await pagina.locator('.porque button', { hasText: 'Fechar' }).click();
  assert.equal(await pagina.locator('.porque:visible').count(), 0);

  // Um erro ao sair do repertório: nem antes da análise, nem no cartão do resumo, se diz qual era a jogada da linha.
  await irPara(pagina, { tipo: 'partida', id: PARTIDA_COM_SAIDA.id });
  await pagina.locator('.mensagem:visible', { hasText: 'Saíste do repertório com 3...g5.' }).waitFor();
  assert.match(await pagina.locator('main').innerText(), /a tua linha era outra\./);
  const daAbertura = pagina.locator('.vista-do-resumo .da-abertura');
  await daAbertura.waitFor({ timeout: 60_000 });
  assert.match(await daAbertura.innerText(), /a tua linha era outra\./);
  assert.doesNotMatch(await pagina.locator('main').innerText(), /Bf5/, 'o resumo não diz a resposta');
  await capturar('saida-por-resolver');
  await botao(/Rever o/).click();
  while (!(await pagina.locator('button:visible', { hasText: 'Ver o resumo' }).count())) {
    await botao(/^(Mostrar|Seguinte)$/).click();
    await pagina.waitForTimeout(200);
  }
  await botao('Ver o resumo').click();
  await daAbertura.waitFor();
  assert.match(await daAbertura.innerText(), /a tua linha era 3\.\.\.Bf5\./, 'depois de resolvido, já se diz');

  // 5. A meio de uma partida: pergunta antes, espera pelo bot, mostra a melhor e conta como ajuda.
  await irPara(pagina, { tipo: 'jogar', id: 'realista' });
  await botao('De brancas').click();
  await pagina.locator('.mensagem:visible', { hasText: 'Boa sorte' }).waitFor();
  await pagina.waitForFunction(() => getComputedStyle(document.querySelector('.tabuleiro')!).pointerEvents !== 'none');
  const minhas = CONTRA_O_BOT.split(' ').filter((_, i) => i % 2 === 0);
  const haver = (n: number) => pagina.waitForFunction((k: number) => document.querySelectorAll('.jogadas button').length === k, n);
  const efeito = pagina.locator('.faixa .ver-porque');
  for (const [i, uci] of minhas.entries()) {
    await jogar(pagina, uci);
    if (uci === 'c1h6') {
      // O bot ainda está a pensar.
      await efeito.filter({ hasText: 'Bh6' }).click();
      assert.match(await frases(), /Queres ver a melhor em vez de Bh6\? Conta como ajuda/);
      await capturar('bot-pergunta');
      if (nome === 'pc') {
        // O bot joga enquanto se lê a pergunta: ela não pode fugir.
        await haver(2 * i + 2);
        await pagina.waitForTimeout(400);
        assert.match(await frases(), /Queres ver a melhor em vez de Bh6\?/);
        await botao('Ver a melhor').click();
      } else {
        await botao('Ver a melhor').click();
        assert.match(await frases(), /O bot está a pensar/);
      }
      await pronto();
      await pagina.waitForTimeout(400);
      await haver(2 * i + 2);
      const setas = await sinaisNoTabuleiro(pagina);
      assert.ok(setas.some((s) => s.startsWith('g7 h6 castigo')) && setas.some((s) => s.includes(' melhor')), `faltam as setas: ${setas.join(' | ')}`);
      await capturar('bot-melhor');
      await botao('Voltar ao jogo').click();
      // Uma pista a meio, e a melhor outra vez: ao voltar, o botão da pista tem de estar pronto.
      await botao(/^Pista$/).click();
      await efeito.filter({ hasText: 'Bh6' }).click();
      await botao('Voltar ao jogo').click();
      assert.ok(await pagina.locator('button:visible', { hasText: /^Pista$/ }).isEnabled(), 'a pista ficou desligada');
      continue;
    }
    await haver(2 * i + 2);
    await pagina.locator('.mensagem:visible', { hasText: 'tua vez' }).waitFor();
  }
  assert.equal(await pagina.locator('.porque:visible').count(), 0);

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
