import { Op, QueryTypes, type Sequelize } from 'sequelize';
import { ExecutionTache, TachePlanifiee } from '../../db/models';
import type { Journal } from '../../lib/journal';

const CONSERVATION_MS = 30 * 24 * 3_600_000;

/** Échec dont le message, sans donnée personnelle, peut être enregistré et montré à l'équipe. */
export class ErreurTache extends Error {
  override name = 'ErreurTache';
}

export type ResultatTache = 'reussie' | 'echouee' | 'ignoree';

/** Exécute les tâches planifiées, lancées par cron, et garde la trace de chaque exécution. */
export class ServiceTaches {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly journal: Journal,
    private readonly traitements: Record<string, () => Promise<unknown>>,
  ) {}

  get codes(): string[] {
    return Object.keys(this.traitements);
  }

  /** `ignoree` : tâche désactivée, ou exécution précédente encore en cours. */
  async executer(code: string): Promise<ResultatTache> {
    const traitement = this.traitements[code];
    if (!traitement) throw new ErreurTache(`Tâche inconnue : ${code}`);
    const tache = await TachePlanifiee.findOne({ where: { code } });
    if (!tache) throw new ErreurTache(`Tâche absente de la base : ${code}`);
    if (!tache.estActive) return 'ignoree';

    // Le verrou appartient à la connexion : MySQL le libère seul si le processus s'arrête.
    return this.sequelize.transaction(async (transaction) => {
      const verrou = { type: QueryTypes.SELECT as const, replacements: { code }, transaction };
      const [prise] = await this.sequelize.query<{ obtenu: string | number }>(
        "SELECT GET_LOCK(CONCAT(DATABASE(), ':', :code), 0) AS obtenu",
        verrou,
      );
      if (Number(prise?.obtenu) !== 1) return 'ignoree';
      try {
        return await this.tracer(tache, traitement);
      } finally {
        await this.sequelize.query("SELECT RELEASE_LOCK(CONCAT(DATABASE(), ':', :code))", verrou);
      }
    });
  }

  private async tracer({ idTachePlanifiee, code }: TachePlanifiee, traitement: () => Promise<unknown>) {
    const dateDebut = new Date();
    // Le verrou est libre : une exécution encore « en cours » a été interrompue.
    await ExecutionTache.update(
      { statut: 'echouee', erreur: 'Exécution interrompue', dateFin: dateDebut },
      { where: { idTachePlanifiee, statut: 'enCours' } },
    );
    const execution = await ExecutionTache.create({ idTachePlanifiee, statut: 'enCours', dateDebut });
    let erreur: unknown;
    try {
      await traitement();
    } catch (cause) {
      erreur = cause;
      this.journal.error({ err: cause, tache: code }, "échec d'une tâche planifiée");
    }
    const dateFin = new Date();
    const statut = erreur === undefined ? 'reussie' : 'echouee';
    await execution.update({
      statut,
      dateFin,
      dureeMs: dateFin.getTime() - dateDebut.getTime(),
      erreur: erreur === undefined ? null : decrire(erreur),
    });
    await ExecutionTache.destroy({
      where: { idTachePlanifiee, dateDebut: { [Op.lt]: new Date(dateDebut.getTime() - CONSERVATION_MS) } },
    });
    return statut;
  }
}

/** Le message d'une erreur technique peut citer des données : seul son type est enregistré. */
function decrire(erreur: unknown): string {
  if (erreur instanceof ErreurTache) return erreur.message.slice(0, 500);
  return erreur instanceof Error ? erreur.name : 'Erreur inconnue';
}
