import type { ConjuntoDeSons } from './preferencias.ts';

export const SONS = ['jogada', 'captura', 'xeque', 'roque', 'promocao', 'erro', 'fim'] as const;
export type Som = (typeof SONS)[number];

/** Estes vêm logo a seguir a uma jogada: esperam que ela acabe de soar. */
const DEPOIS_DA_JOGADA: ReadonlySet<Som> = new Set(['erro', 'fim']);
/** Um som que ainda não estava pronto só toca se não chegar tarde demais. */
const TARDE_DEMAIS_MS = 600;

/** Cada jogada tem um som só: o do que ela tem de mais importante. */
export function somDoLance(san: string): Som {
  if (/[+#]$/.test(san)) return 'xeque';
  if (san.includes('=')) return 'promocao';
  if (san.startsWith('O-O')) return 'roque';
  return san.includes('x') ? 'captura' : 'jogada';
}

/** O ouvido não sente o volume em linha reta: assim, meio volume soa mesmo a metade. */
const ganhoDoVolume = (volume: number): number => (volume / 100) ** 1.6;

export interface GostosDeSom {
  readonly som: boolean;
  /** De 0 a 100. */
  readonly volume: number;
  readonly conjunto: ConjuntoDeSons;
}

/** As batidas de um conjunto. `pedido` fica vazio se algum som falhou, para tentar outra vez. */
interface Conjunto {
  prontos: Map<Som, AudioBuffer>;
  pedido: Promise<void> | null;
}

/** Batidas de madeira (ver public/sons/LEIA-ME.md). As do conjunto escolhido ficam em memória, para tocarem logo. */
export class Sons {
  #gostos: GostosDeSom;
  #audio: AudioContext | null = null;
  #volume: GainNode | null = null;
  #conjuntos = new Map<ConjuntoDeSons, Conjunto>();
  /** Quando acaba o último som, no relógio do áudio. */
  #acabaAs = 0;

  constructor(gostos: GostosDeSom) {
    this.#gostos = gostos;
  }

  /** O navegador só deixa haver som depois de um toque. Chamar em resposta a um. */
  acordar(): void {
    if (this.#gostos.som) this.#ligar();
  }

  tocar(som: Som): void {
    if (this.#gostos.som) this.ouvir(som);
  }

  /** Toca mesmo com os sons desligados: é para os experimentares nas Definições. */
  ouvir(som: Som): void {
    const audio = this.#ligar();
    if (!audio) return;
    const { prontos, pedido } = this.#carregar(audio, this.#gostos.conjunto);
    const gravacao = prontos.get(som);
    if (gravacao) return this.#lancar(audio, som, gravacao);
    const quando = performance.now();
    void pedido?.then(() => {
      const chegou = prontos.get(som);
      if (chegou && performance.now() - quando < TARDE_DEMAIS_MS) this.#lancar(audio, som, chegou);
    });
  }

  #ligar(): AudioContext | null {
    try {
      if (!this.#audio) {
        this.#audio = new AudioContext();
        this.#volume = this.#audio.createGain();
        this.#volume.connect(this.#audio.destination);
      }
      if (this.#audio.state !== 'running') void this.#audio.resume().catch(() => {});
      this.#carregar(this.#audio, this.#gostos.conjunto);
      return this.#audio;
    } catch {
      return null; // Aparelho sem som: a app continua na mesma.
    }
  }

  /** Só se abre o conjunto escolhido. O outro fica para quando o escolheres. */
  #carregar(audio: AudioContext, qual: ConjuntoDeSons): Conjunto {
    const conjunto: Conjunto = this.#conjuntos.get(qual) ?? { prontos: new Map(), pedido: null };
    this.#conjuntos.set(qual, conjunto);
    const abrir = async (som: Som) => {
      const resposta = await fetch(`${import.meta.env.BASE_URL}sons/${qual}/${som}.wav`);
      if (!resposta.ok) throw new Error(`Falta o som ${som}.`);
      conjunto.prontos.set(som, await audio.decodeAudioData(await resposta.arrayBuffer()));
    };
    conjunto.pedido ??= Promise.allSettled(SONS.map(abrir)).then((feitos) => {
      // Se algum falhou (sem rede na primeira visita, por exemplo), tenta outra vez no próximo.
      if (feitos.some((f) => f.status === 'rejected')) conjunto.pedido = null;
    });
    return conjunto;
  }

  #lancar(audio: AudioContext, som: Som, gravacao: AudioBuffer): void {
    this.#volume!.gain.value = ganhoDoVolume(this.#gostos.volume);
    const agora = audio.currentTime;
    const inicio = DEPOIS_DA_JOGADA.has(som) ? Math.max(agora, this.#acabaAs) : agora;
    const fonte = new AudioBufferSourceNode(audio, { buffer: gravacao });
    fonte.connect(this.#volume!);
    fonte.start(inicio);
    this.#acabaAs = inicio + gravacao.duration;
  }
}
