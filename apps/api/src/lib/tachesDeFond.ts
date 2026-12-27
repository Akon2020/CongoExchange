import type { Journal } from './journal';

/** Traitements lancés sans retarder la réponse. L'arrêt de l'API les attend. */
export class TachesDeFond {
  private readonly enCours = new Set<Promise<void>>();

  constructor(private readonly journal: Journal) {}

  lancer(nom: string, traitement: () => Promise<unknown>): void {
    const tache = traitement()
      .then(() => undefined)
      .catch((erreur: unknown) => {
        this.journal.error({ err: erreur, tache: nom }, "échec d'une tâche de fond");
      })
      .finally(() => this.enCours.delete(tache));
    this.enCours.add(tache);
  }

  async attendre(): Promise<void> {
    while (this.enCours.size > 0) await Promise.all(this.enCours);
  }
}
