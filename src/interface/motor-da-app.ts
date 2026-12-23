import { ligacaoWorker } from '../motor/ligacao-worker.ts';
import { Motor } from '../motor/motor.ts';

/** Um motor que só é descarregado quando é preciso, e fica pronto para as vezes seguintes. */
function motorDaApp() {
  let motor: Motor | null = null;
  return {
    obter: (): Motor => (motor ??= new Motor(ligacaoWorker())),
    /** Deita fora um motor avariado, para a próxima tentativa começar do zero. */
    reiniciar(): void {
      motor?.fechar();
      motor = null;
    },
  };
}

/** Joga pelo bot, julga as saídas da linha e dá pistas. */
export const motorDoBot = motorDaApp();
/** Só avalia, nas partidas livres. À parte, para o bot nunca ficar à espera dele. */
export const motorDaVantagem = motorDaApp();
