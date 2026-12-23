import { ligacaoWorker } from '../motor/ligacao-worker.ts';
import { Motor } from '../motor/motor.ts';

let motor: Motor | null = null;

/** O motor só é descarregado quando é preciso, e fica pronto para as linhas seguintes. */
export const obterMotor = (): Motor => (motor ??= new Motor(ligacaoWorker()));

/** Deita fora um motor avariado, para a próxima tentativa começar do zero. */
export function reiniciarMotor(): void {
  motor?.fechar();
  motor = null;
}
