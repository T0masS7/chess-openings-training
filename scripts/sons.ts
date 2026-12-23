/**
 * Faz os sons da app (public/sons/) a partir das batidas de madeira do pacote "Impact Sounds"
 * do Kenney (CC0). Só é preciso para mudar os sons: a app usa os ficheiros já feitos.
 *
 * Uso: node scripts/sons.ts <pasta do pacote aberto>   (precisa do ffmpeg)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const pacote = process.argv[2];
if (!pacote) throw new Error('Diz onde está o pacote: node scripts/sons.ts <pasta>');

/** Chega para o som da madeira, e ocupa menos do que a qualidade de um CD. */
const TAXA = 32000;

interface Batida {
  /** Ficheiro do pacote, sem "impactWood_" nem ".ogg". */
  de: string;
  /** Segundos depois do início do som. */
  quando?: number;
  /** Acima de 1 fica mais agudo e mais curto. */
  tom?: number;
  volume?: number;
  /** Tira os agudos, para soar abafado. */
  abafada?: boolean;
}

const SONS: Record<string, { dura: number; batidas: Batida[] }> = {
  jogada: { dura: 0.1, batidas: [{ de: 'light_000', tom: 1.3, volume: 0.8 }] },
  // Duas peças a bater uma na outra, quase ao mesmo tempo.
  captura: {
    dura: 0.16,
    batidas: [
      { de: 'light_004', tom: 1.5 },
      { de: 'medium_002', tom: 1.15, quando: 0.032 },
    ],
  },
  xeque: {
    dura: 0.21,
    batidas: [
      { de: 'light_002', tom: 1.7, volume: 0.9 },
      { de: 'light_000', tom: 2.1, quando: 0.095 },
    ],
  },
  // O rei e depois a torre.
  roque: {
    dura: 0.26,
    batidas: [
      { de: 'light_000', tom: 1.3, volume: 0.85 },
      { de: 'light_004', tom: 1.12, quando: 0.14, volume: 0.9 },
    ],
  },
  promocao: {
    dura: 0.3,
    batidas: [
      { de: 'medium_002', tom: 1.2, volume: 0.8 },
      { de: 'light_000', tom: 1.6, quando: 0.09, volume: 0.9 },
      { de: 'light_002', tom: 2.4, quando: 0.18 },
    ],
  },
  erro: {
    dura: 0.26,
    batidas: [
      { de: 'light_000', tom: 1.05, abafada: true },
      { de: 'light_000', tom: 0.8, quando: 0.11, abafada: true },
    ],
  },
  // Três batidas a subir, mais espaçadas do que as da promoção.
  fim: {
    dura: 0.5,
    batidas: [
      { de: 'light_000', tom: 1.2, volume: 0.85 },
      { de: 'light_000', tom: 1.5, quando: 0.15, volume: 0.9 },
      { de: 'light_000', tom: 1.8, quando: 0.3 },
    ],
  },
};

function abrir(nome: string): Float32Array {
  const ficheiro = join(pacote!, 'Audio', `impactWood_${nome}.ogg`);
  const { stdout, stderr, status } = spawnSync('ffmpeg', [
    ...['-v', 'error', '-i', ficheiro, '-f', 'f32le', '-ac', '1', '-ar', String(TAXA), '-'],
  ]);
  if (status !== 0) throw new Error(`Não consegui abrir ${ficheiro}: ${stderr}`);
  return new Float32Array(new Uint8Array(stdout).buffer);
}

/** Um filtro simples: devolve só o que fica abaixo desta frequência. */
function graves(som: Float32Array, hz: number): Float32Array {
  const peso = 1 - Math.exp((-2 * Math.PI * hz) / TAXA);
  let antes = 0;
  return som.map((x) => (antes += peso * (x - antes)));
}
const semGraves = (som: Float32Array, hz: number): Float32Array => {
  const baixo = graves(som, hz);
  return som.map((x, i) => x - baixo[i]!);
};

function preparar({ de, tom = 1, abafada = false }: Batida): Float32Array {
  const som = abrir(de);
  const inicio = som.findIndex((x) => Math.abs(x) > 0.02);
  const tamanho = Math.floor((som.length - inicio - 1) / tom);
  const mudado = Float32Array.from({ length: tamanho }, (_, i) => {
    const onde = inicio + i * tom;
    const n = Math.floor(onde);
    return som[n]! + (som[n + 1]! - som[n]!) * (onde - n);
  });
  // Os telemóveis quase não tocam graves. Sem eles, a batida ouve-se mais alto e mais nítida.
  const limpo = abafada ? graves(graves(semGraves(mudado, 220), 900), 900) : semGraves(semGraves(mudado, 220), 220);
  const brilho = abafada ? null : semGraves(limpo, 1500);
  const pronto = brilho ? limpo.map((x, i) => x + 1.5 * brilho[i]!) : limpo;
  const maximo = pronto.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  // O primeiro estalo é muito mais forte do que o resto. Assim ouve-se também o corpo da madeira.
  return pronto.map((x) => Math.tanh((2 * x) / maximo) / Math.tanh(2));
}

function wav(som: Float32Array): Buffer {
  const cabeca = Buffer.alloc(44);
  const dados = Buffer.alloc(som.length * 2);
  som.forEach((x, i) => dados.writeInt16LE(Math.round(x * 32767), i * 2));
  cabeca.write('RIFF', 0);
  cabeca.writeUInt32LE(36 + dados.length, 4);
  cabeca.write('WAVEfmt ', 8);
  cabeca.writeUInt32LE(16, 16);
  cabeca.writeUInt16LE(1, 20); // PCM, sem compressão: toca em todos os aparelhos.
  cabeca.writeUInt16LE(1, 22); // Um canal.
  cabeca.writeUInt32LE(TAXA, 24);
  cabeca.writeUInt32LE(TAXA * 2, 28);
  cabeca.writeUInt16LE(2, 32);
  cabeca.writeUInt16LE(16, 34);
  cabeca.write('data', 36);
  cabeca.writeUInt32LE(dados.length, 40);
  return Buffer.concat([cabeca, dados]);
}

const pasta = new URL('../public/sons/', import.meta.url);
mkdirSync(pasta, { recursive: true });
for (const [nome, { dura, batidas }] of Object.entries(SONS)) {
  const som = new Float32Array(Math.round(dura * TAXA));
  for (const batida of batidas) {
    const comeco = Math.round((batida.quando ?? 0) * TAXA);
    preparar(batida).forEach((x, i) => {
      if (comeco + i < som.length) som[comeco + i]! += x * (batida.volume ?? 1);
    });
  }
  const maximo = som.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  const alvo = 0.9 * (batidas[0]!.volume && batidas.length === 1 ? batidas[0]!.volume : 1);
  const saida = Math.round(0.02 * TAXA);
  // O fim apaga-se aos poucos, para não dar um estalido.
  const pronto = som.map((x, i) => (x / maximo) * alvo * Math.min(1, (som.length - i) / saida));
  writeFileSync(new URL(`${nome}.wav`, pasta), wav(pronto));
  console.log(`${nome}.wav  ${Math.round(dura * 1000)} ms  ${Math.round((pronto.length * 2) / 1024)} KB`);
}
