import { ErreurTache } from '../taches/taches.service';
import type { ServiceRegistre } from './registre.service';

const MAXIMUM_CITE = 10;

const citer = (nom: string, ids: string[]) =>
  ids.length === 0 ? [] : [`${ids.length} ${nom} (${ids.slice(0, MAXIMUM_CITE).join(', ')})`];

/** Tâche nocturne : échoue, et donc se voit, dès qu'une anomalie existe. Ne corrige rien. */
export async function controlerRegistre(registre: ServiceRegistre): Promise<void> {
  const { comptesEnEcart, comptesNegatifs, transactionsDesequilibrees } = await registre.controler();
  const anomalies = [
    ...citer('comptes en écart', comptesEnEcart),
    ...citer('comptes clients négatifs', comptesNegatifs),
    ...citer('transactions déséquilibrées', transactionsDesequilibrees),
  ];
  if (anomalies.length > 0) throw new ErreurTache(`Registre : ${anomalies.join(' ; ')}`);
}
