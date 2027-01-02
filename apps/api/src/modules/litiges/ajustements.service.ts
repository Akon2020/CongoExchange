import { Op, type Sequelize, type Transaction } from 'sequelize';
import { AjustementSolde, Cryptomonnaie, Utilisateur } from '../../db/models';
import { normaliserDecimal, sontEgaux, tronquer } from '../../lib/argent';
import { ErreurMetier, refuserChamp } from '../../lib/erreurs';
import type { ServiceAudit } from '../audit/audit.service';
import { lireMembres } from '../equipe/nomsMembres';
import type { ServiceNotifications } from '../notifications/notifications.service';
import { ecrireNombre } from '../operations/affichage';
import { mouvementAjustement } from '../operations/mouvements';
import type { ServiceRegistre } from '../registre/registre.service';
import { lireClients } from './lectureLitiges.service';
import type { FiltresAjustements, NouvelAjustement } from './litiges.schema';
import { avantCurseur, type Auteur } from './litiges.service';

/** Correction manuelle d'un solde : demandée par un membre, appliquée après l'accord d'un autre. */
export class ServiceAjustements {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly registre: ServiceRegistre,
    private readonly notifications: ServiceNotifications,
    private readonly audit: ServiceAudit,
  ) {}

  async demander(demande: NouvelAjustement, auteur: Auteur) {
    const { idUtilisateur, symbole, montant, ...reste } = demande;
    const ajustement = await this.sequelize.transaction(async (transaction) => {
      const client = await Utilisateur.findByPk(idUtilisateur, { transaction });
      if (!client || client.statut === 'ferme') throw refuserChamp('idUtilisateur', 'Client introuvable');
      const crypto = await Cryptomonnaie.findOne({ where: { symbole }, transaction });
      if (!crypto) throw refuserChamp('symbole', 'Crypto introuvable');
      if (!sontEgaux(tronquer(montant, crypto.decimales), montant)) {
        throw refuserChamp('montant', `${crypto.decimales} décimales au plus`);
      }
      const cree = await AjustementSolde.create(
        { ...reste, idUtilisateur, montant, idCrypto: crypto.idCrypto, idMembreDemandeur: auteur.idMembre },
        { transaction },
      );
      await this.tracer('ajustement.demande', cree, auteur, { apres: demande }, transaction);
      return cree;
    });
    return this.lire(ajustement.idAjustementSolde);
  }

  async lister({ statut, idUtilisateur, curseur, limite }: FiltresAjustements) {
    const ajustements = await AjustementSolde.findAll({
      where: {
        [Op.and]: [
          ...(statut ? [{ statut }] : []),
          ...(idUtilisateur ? [{ idUtilisateur }] : []),
          ...avantCurseur('idAjustementSolde', curseur),
        ],
      },
      order: [['idAjustementSolde', 'DESC']],
      limit: limite + 1,
    });
    const page = ajustements.slice(0, limite);
    return {
      donnees: await presenter(page),
      curseurSuivant: ajustements.length > limite ? (page.at(-1)?.idAjustementSolde ?? null) : null,
    };
  }

  /** L'accord applique aussitôt la correction. Un débit ne rend jamais un solde négatif. */
  async approuver(idAjustementSolde: string, auteur: Auteur) {
    const ajustement = await this.decider(idAjustementSolde, 'approuve', auteur, async (ligne, transaction) => {
      const { idUtilisateur, idCrypto, sens, montant } = ligne;
      await this.registre.enregistrer(
        {
          libelle: `Ajustement ${ligne.referenceLiee ?? idAjustementSolde}`,
          idAjustementSolde,
          lignes: mouvementAjustement({ idUtilisateur, idCrypto, sens, montant }),
        },
        transaction,
      );
    });
    const { idUtilisateur, idCrypto, sens, montant } = ajustement;
    const { symbole } = await Cryptomonnaie.findByPk(idCrypto, { rejectOnEmpty: true });
    this.notifications.annoncer(sens === 'credit' ? 'soldeCredite' : 'soldeDebite', idUtilisateur, {
      variables: ({ langue }) => ({ montant: ecrireNombre(montant, symbole, langue), crypto: symbole }),
    });
    return this.lire(idAjustementSolde);
  }

  async refuser(idAjustementSolde: string, motif: string, auteur: Auteur) {
    await this.decider(idAjustementSolde, 'refuse', auteur, () => Promise.resolve(), motif);
    return this.lire(idAjustementSolde);
  }

  private async decider(
    idAjustementSolde: string,
    statut: 'approuve' | 'refuse',
    auteur: Auteur,
    appliquer: (ajustement: AjustementSolde, transaction: Transaction) => Promise<void>,
    motif?: string,
  ): Promise<AjustementSolde> {
    return this.sequelize.transaction(async (transaction) => {
      const ajustement = await AjustementSolde.findByPk(idAjustementSolde, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!ajustement) throw introuvable();
      if (ajustement.statut !== 'enAttente') {
        throw new ErreurMetier(409, 'STATUT_INCOMPATIBLE', 'Cet ajustement a déjà reçu une décision.');
      }
      if (ajustement.idMembreDemandeur === auteur.idMembre) {
        throw new ErreurMetier(409, 'SECONDE_PERSONNE_REQUISE', 'La décision revient à une autre personne.');
      }
      await ajustement.update(
        { statut, idMembreApprobateur: auteur.idMembre, dateDecision: new Date() },
        { transaction },
      );
      await appliquer(ajustement, transaction);
      await this.tracer(`ajustement.${statut}`, ajustement, auteur, { motif }, transaction);
      return ajustement;
    });
  }

  private async lire(idAjustementSolde: string) {
    const [ajustement] = await presenter([await AjustementSolde.findByPk(idAjustementSolde, { rejectOnEmpty: true })]);
    if (!ajustement) throw introuvable();
    return ajustement;
  }

  private async tracer(
    action: string,
    { idAjustementSolde }: AjustementSolde,
    { idMembre, infos }: Auteur,
    suite: { apres?: Record<string, unknown>; motif?: string },
    transaction: Transaction,
  ): Promise<void> {
    await this.audit.enregistrer(
      {
        acteur: { type: 'membre', id: idMembre },
        action,
        entite: 'ajustementsSolde',
        idEntite: idAjustementSolde,
        ...suite,
        infos,
      },
      transaction,
    );
  }
}

const introuvable = () => new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cet ajustement est introuvable.');

async function presenter(ajustements: AjustementSolde[]) {
  const [clients, cryptos, membres] = await Promise.all([
    lireClients(ajustements.map(({ idUtilisateur }) => idUtilisateur)),
    Cryptomonnaie.findAll({ where: { idCrypto: ajustements.map(({ idCrypto }) => idCrypto) } }),
    lireMembres(ajustements.flatMap((a) => [a.idMembreDemandeur, a.idMembreApprobateur])),
  ]);
  const symboles = new Map(cryptos.map(({ idCrypto, symbole }) => [idCrypto, symbole]));
  return ajustements.map((a) => ({
    idAjustementSolde: a.idAjustementSolde,
    client: clients.get(a.idUtilisateur) ?? null,
    symbole: symboles.get(a.idCrypto) ?? '',
    sens: a.sens,
    montant: normaliserDecimal(a.montant),
    motif: a.motif,
    commentaire: a.commentaire,
    referenceLiee: a.referenceLiee,
    statut: a.statut,
    demandeur: membres.get(a.idMembreDemandeur) ?? null,
    approbateur: (a.idMembreApprobateur && membres.get(a.idMembreApprobateur)) ?? null,
    dateDecision: a.dateDecision,
    dateCreation: a.dateCreation,
  }));
}
