export type Som = 'jogada' | 'captura' | 'erro' | 'fim';

interface Nota {
  /** Hz. */
  tom: number;
  /** Segundos depois do início do som. */
  quando: number;
  dura: number;
  volume: number;
  forma: OscillatorType;
}

const toque = (tom: number, quando = 0): Nota => ({ tom, quando, dura: 0.09, volume: 0.5, forma: 'triangle' });
const nota = (tom: number, quando: number): Nota => ({ tom, quando, dura: 0.22, volume: 0.22, forma: 'sine' });

const SONS: Record<Som, readonly Nota[]> = {
  jogada: [toque(240)],
  captura: [toque(320), toque(170, 0.05)],
  // Um pouco depois da jogada, para não se atropelarem.
  erro: [nota(294, 0.05), nota(208, 0.18)],
  fim: [nota(523, 0.12), nota(659, 0.24), nota(784, 0.36)],
};

/** Sons feitos na hora pelo navegador: não há ficheiros para descarregar. */
export class Sons {
  #preferencias: { readonly som: boolean };
  #audio: AudioContext | null = null;

  constructor(preferencias: { readonly som: boolean }) {
    this.#preferencias = preferencias;
  }

  /** O navegador só deixa haver som depois de um toque. Chamar em resposta a um. */
  acordar(): AudioContext | null {
    if (!this.#preferencias.som) return null;
    try {
      this.#audio ??= new AudioContext();
      if (this.#audio.state !== 'running') void this.#audio.resume().catch(() => {});
      return this.#audio;
    } catch {
      return null; // Aparelho sem som: a app continua na mesma.
    }
  }

  tocar(som: Som): void {
    const audio = this.acordar();
    if (!audio) return;
    for (const { tom, quando, dura, volume, forma } of SONS[som]) {
      const inicio = audio.currentTime + quando;
      const oscilador = audio.createOscillator();
      const ganho = audio.createGain();
      oscilador.type = forma;
      oscilador.frequency.setValueAtTime(tom, inicio);
      if (forma === 'triangle') oscilador.frequency.exponentialRampToValueAtTime(tom / 2, inicio + dura);
      ganho.gain.setValueAtTime(volume, inicio);
      ganho.gain.exponentialRampToValueAtTime(0.001, inicio + dura);
      oscilador.connect(ganho).connect(audio.destination);
      oscilador.start(inicio);
      oscilador.stop(inicio + dura);
    }
  }
}
