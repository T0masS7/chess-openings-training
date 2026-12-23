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
}

/** Batidas de madeira gravadas (ver public/sons/LEIA-ME.md). Ficam em memória, para tocarem logo. */
export class Sons {
  #gostos: GostosDeSom;
  #audio: AudioContext | null = null;
  #volume: GainNode | null = null;
  #prontos = new Map<Som, AudioBuffer>();
  #aCarregar: Promise<unknown> | null = null;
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
    if (this.#prontos.has(som)) return this.#lancar(audio, som);
    const pedido = performance.now();
    void this.#aCarregar?.then(() => {
      if (performance.now() - pedido < TARDE_DEMAIS_MS) this.#lancar(audio, som);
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
      this.#aCarregar ??= this.#carregar(this.#audio);
      return this.#audio;
    } catch {
      return null; // Aparelho sem som: a app continua na mesma.
    }
  }

  async #carregar(audio: AudioContext): Promise<void> {
    const abrir = async (som: Som) => {
      const resposta = await fetch(`${import.meta.env.BASE_URL}sons/${som}.wav`);
      if (!resposta.ok) throw new Error(`Falta o som ${som}.`);
      this.#prontos.set(som, await audio.decodeAudioData(await resposta.arrayBuffer()));
    };
    const feitos = await Promise.allSettled(SONS.map(abrir));
    // Se algum falhou (sem rede na primeira visita, por exemplo), tenta outra vez no próximo.
    if (feitos.some((f) => f.status === 'rejected')) this.#aCarregar = null;
  }

  #lancar(audio: AudioContext, som: Som): void {
    const gravacao = this.#prontos.get(som);
    if (!gravacao) return;
    this.#volume!.gain.value = ganhoDoVolume(this.#gostos.volume);
    const agora = audio.currentTime;
    const inicio = DEPOIS_DA_JOGADA.has(som) ? Math.max(agora, this.#acabaAs) : agora;
    const fonte = new AudioBufferSourceNode(audio, { buffer: gravacao });
    fonte.connect(this.#volume!);
    fonte.start(inicio);
    this.#acabaAs = inicio + gravacao.duration;
  }
}
