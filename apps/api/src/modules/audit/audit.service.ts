import { Op, type Transaction } from 'sequelize';
import { EvenementAudit, Verrou } from '../../db/models';
import { sha256 } from '../../lib/chiffrement';
import type { InfosRequete } from '../../lib/requete';

export interface EntreeAudit {
  acteur: { type: 'membre' | 'client'; id: string } | { type: 'systeme' };
  /** Code de la forme « domaine.action ». */
  action: string;
  /** Table concernée. */
  entite: string;
  idEntite?: string;
  /** Jamais de donnée personnelle en clair ni de secret : le journal ne peut pas être corrigé. */
  avant?: Record<string, unknown>;
  apres?: Record<string, unknown>;
  motif?: string;
  idMembreApprobateur?: string;
  infos?: InfosRequete;
}

type Contenu = Pick<
  EvenementAudit,
  | 'acteur'
  | 'idMembre'
  | 'idUtilisateur'
  | 'action'
  | 'entite'
  | 'idEntite'
  | 'valeurAvant'
  | 'valeurApres'
  | 'motif'
  | 'idMembreApprobateur'
  | 'adresseIp'
  | 'appareil'
  | 'idRequete'
  | 'empreintePrecedente'
  | 'dateAction'
>;

const TAILLE_LOT = 500;

/** MySQL réordonne les clés d'un objet JSON : l'empreinte se calcule sur des clés triées. */
function trier(valeur: unknown): unknown {
  if (Array.isArray(valeur)) return valeur.map(trier);
  if (valeur === null || typeof valeur !== 'object') return valeur;
  const paires = Object.entries(valeur).sort(([a], [b]) => (a < b ? -1 : 1));
  return Object.fromEntries(paires.map(([cle, contenu]) => [cle, trier(contenu)]));
}

export function calculerEmpreinte(e: Contenu): string {
  return sha256(
    JSON.stringify([
      e.empreintePrecedente,
      e.dateAction.toISOString(),
      e.acteur,
      e.idMembre,
      e.idUtilisateur,
      e.action,
      e.entite,
      e.idEntite,
      trier(e.valeurAvant),
      trier(e.valeurApres),
      e.motif,
      e.idMembreApprobateur,
      e.adresseIp,
      e.appareil,
      e.idRequete,
    ]),
  );
}

export interface VerificationChaine {
  estIntacte: boolean;
  nombreVerifie: number;
  /** Première entrée qui ne correspond pas à son empreinte ou à la précédente. */
  idPremiereRupture: string | null;
}

export class ServiceAudit {
  /** Écrit une entrée dans la transaction de l'action : l'une n'existe jamais sans l'autre. */
  async enregistrer(entree: EntreeAudit, transaction: Transaction): Promise<void> {
    // Une seule transaction à la fois prolonge la chaîne. À appeler en dernier, pour un verrou court.
    await Verrou.findOne({
      where: { code: 'audit' },
      transaction,
      lock: transaction.LOCK.UPDATE,
      rejectOnEmpty: true,
    });
    const precedent = await EvenementAudit.findOne({
      attributes: ['idEvenementAudit', 'empreinte'],
      order: [['idEvenementAudit', 'DESC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const { acteur, infos } = entree;
    const contenu: Contenu = {
      acteur: acteur.type,
      idMembre: acteur.type === 'membre' ? acteur.id : null,
      idUtilisateur: acteur.type === 'client' ? acteur.id : null,
      action: entree.action,
      entite: entree.entite,
      idEntite: entree.idEntite ?? null,
      valeurAvant: entree.avant ?? null,
      valeurApres: entree.apres ?? null,
      motif: entree.motif ?? null,
      idMembreApprobateur: entree.idMembreApprobateur ?? null,
      adresseIp: infos?.adresseIp ?? null,
      appareil: infos?.nomAppareil ?? null,
      idRequete: infos?.idRequete ?? null,
      empreintePrecedente: precedent?.empreinte ?? null,
      dateAction: new Date(),
    };
    await EvenementAudit.create({ ...contenu, empreinte: calculerEmpreinte(contenu) }, { transaction });
  }

  async verifierChaine(): Promise<VerificationChaine> {
    let precedente: string | null = null;
    let dernierId = '0';
    let nombreVerifie = 0;
    for (;;) {
      const lot: EvenementAudit[] = await EvenementAudit.findAll({
        where: { idEvenementAudit: { [Op.gt]: dernierId } },
        order: [['idEvenementAudit', 'ASC']],
        limit: TAILLE_LOT,
      });
      for (const evenement of lot) {
        if (
          evenement.empreintePrecedente !== precedente ||
          evenement.empreinte !== calculerEmpreinte(evenement)
        ) {
          return { estIntacte: false, nombreVerifie, idPremiereRupture: evenement.idEvenementAudit };
        }
        precedente = evenement.empreinte;
        dernierId = evenement.idEvenementAudit;
        nombreVerifie += 1;
      }
      if (lot.length < TAILLE_LOT) return { estIntacte: true, nombreVerifie, idPremiereRupture: null };
    }
  }
}
