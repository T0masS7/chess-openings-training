/**
 * Abre os ecrãs em várias larguras, com os textos mais compridos, e falha se algum ficar mais largo do que a janela.
 * Uso: npm run build && npm run larguras
 */
import { fileURLToPath } from 'node:url';
import { CHAVE_DAS_PARTIDAS, chromium, escolherNivel, irPara, PARTIDA_DE_ENSAIO, PARTIDA_QUE_FUGIU, PARTIDA_REVISTA, servir } from './ensaio.ts';

const LARGURAS = [360, 768, 860, 1040, 1280, 1600];
const PAGINAS: Record<string, unknown>[] = [
  { tipo: 'inicio' }, { tipo: 'aberturas' }, { tipo: 'abertura', origem: { abertura: 'Caro-Kann' } },
  { tipo: 'praticar' }, { tipo: 'puzzles' }, { tipo: 'perigo' }, { tipo: 'sequencia' }, { tipo: 'coordenadas' },
  { tipo: 'finais' }, { tipo: 'partida', id: PARTIDA_REVISTA.id }, { tipo: 'jogar' }, { tipo: 'partidas' }, { tipo: 'partida', id: PARTIDA_DE_ENSAIO.id },
  { tipo: 'treino', origem: { abertura: 'Caro-Kann' } }, { tipo: 'variante', origem: { abertura: 'Caro-Kann', variante: 'Armadilhas' } },
  { tipo: 'perigos', origem: { abertura: 'Caro-Kann' } }, { tipo: 'progresso' }, { tipo: 'nivel' }, { tipo: 'definicoes' },
  { tipo: 'castigar' }, { tipo: 'comer' }, { tipo: 'seguras' }, { tipo: 'jogar', id: 'realista' }, { tipo: 'ganhos' },
  { tipo: 'ganho', id: PARTIDA_QUE_FUGIU.id }, { tipo: 'partida', id: PARTIDA_QUE_FUGIU.id },
];
const PASTA = process.argv[2] ?? fileURLToPath(new URL('../dist', import.meta.url));

const site = await servir(PASTA);
const navegador = await chromium.launch();

async function ensaiar(largura: number): Promise<string[]> {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: 760 }, serviceWorkers: 'block' });
  contexto.setDefaultTimeout(8000);
  const pagina = await contexto.newPage();
  const problemas: string[] = [];
  pagina.on('pageerror', (e: Error) => problemas.push(`${largura}: ${e.message}`));
  await pagina.addInitScript(
    ([chave, partidas]: string[]) => localStorage.setItem(chave!, partidas!),
    [CHAVE_DAS_PARTIDAS, JSON.stringify({ versao: 1, nome: '', partidas: [PARTIDA_DE_ENSAIO, PARTIDA_REVISTA, PARTIDA_QUE_FUGIU] })],
  );
  await pagina.goto(site.url);
  await escolherNivel(pagina);
  for (const p of PAGINAS) {
    const nome = `${String(p['tipo'])} a ${largura} px`;
    await irPara(pagina, p);
    if (p['id'] === PARTIDA_REVISTA.id) {
      // O resumo, com o painel "Porquê?" aberto na jogada que mais custou.
      await pagina.locator('.custou .jogada').click();
      await pagina.locator('button:visible', { hasText: 'Porquê?' }).click();
      await pagina.locator('.porque:visible').waitFor();
    }
    const excesso: number = await pagina.evaluate(() => {
      // O pior caso de cada texto que muda durante o jogo.
      for (const e of document.querySelectorAll('.efeito')) {
        e.innerHTML = '<span class="selo"><svg class="sinal"></svg>Oportunidade perdida: Cxd8=D+</span><small>mate em 14 contra ti → mate em 12 contra ti</small>';
      }
      return document.documentElement.scrollWidth - innerWidth;
    });
    if (excesso > 0) problemas.push(`${nome}: ${excesso} px a mais`);
  }
  await contexto.close();
  return problemas;
}

const problemas = (await Promise.all(LARGURAS.map(ensaiar))).flat();
await navegador.close();
site.fechar();
if (problemas.length > 0) {
  console.error(problemas.join('\n'));
  process.exit(1);
}
console.log(`Larguras: ${PAGINAS.length} ecrãs em ${LARGURAS.length} larguras, nenhum alarga a página.`);
