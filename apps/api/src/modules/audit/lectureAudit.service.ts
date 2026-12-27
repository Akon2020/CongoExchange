import { Op } from 'sequelize';
import { EvenementAudit, MembreEquipe, Role, Utilisateur } from '../../db/models';
import { ErreurMetier } from '../../lib/erreurs';
import { masquerIp } from '../../lib/masquage';

export interface FiltresAudit {
  dateDebut?: Date;
  dateFin?: Date;
  idMembre?: string;
  action?: string;
  curseur?: string;
  limite: number;
}

type Auteur = { nom: string; role: string | null };

/** Consultation seule : le journal ne peut être ni modifié ni supprimé. */
export class ServiceLectureAudit {
  async lister({ dateDebut, dateFin, idMembre, action, curseur, limite }: FiltresAudit) {
    const evenements = await EvenementAudit.findAll({
      where: {
        ...(idMembre ? { idMembre } : {}),
        ...(action ? { action } : {}),
        ...(curseur ? { idEvenementAudit: { [Op.lt]: curseur } } : {}),
        ...(dateDebut || dateFin
          ? {
              dateAction: {
                ...(dateDebut ? { [Op.gte]: dateDebut } : {}),
                ...(dateFin ? { [Op.lt]: dateFin } : {}),
              },
            }
          : {}),
      },
      order: [['idEvenementAudit', 'DESC']],
      limit: limite + 1,
    });
    const page = evenements.slice(0, limite);
    const membres = await this.nommerMembres(page);
    const clients = await this.nommerClients(page);
    return {
      donnees: page.map((evenement) => this.presenter(evenement, membres, clients)),
      curseurSuivant: evenements.length > limite ? (page.at(-1)?.idEvenementAudit ?? null) : null,
    };
  }

  async lire(idEvenementAudit: string) {
    const evenement = await EvenementAudit.findByPk(idEvenementAudit);
    if (!evenement) throw new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cette entrée est introuvable.');
    const membres = await this.nommerMembres([evenement]);
    const clients = await this.nommerClients([evenement]);
    const { idMembreApprobateur, appareil, idRequete, empreinte, empreintePrecedente } = evenement;
    return {
      ...this.presenter(evenement, membres, clients),
      approbateur: idMembreApprobateur ? (membres.get(idMembreApprobateur) ?? null) : null,
      appareil,
      idRequete,
      empreinte,
      empreintePrecedente,
    };
  }

  private presenter(e: EvenementAudit, membres: Map<string, Auteur>, clients: Map<string, Auteur>) {
    const auteur = e.idMembre
      ? membres.get(e.idMembre)
      : e.idUtilisateur
        ? clients.get(e.idUtilisateur)
        : undefined;
    return {
      idEvenementAudit: e.idEvenementAudit,
      dateAction: e.dateAction,
      acteur: e.acteur,
      auteur: auteur ?? null,
      action: e.action,
      entite: e.entite,
      idEntite: e.idEntite,
      valeurAvant: e.valeurAvant,
      valeurApres: e.valeurApres,
      motif: e.motif,
      adresseIpMasquee: e.adresseIp && masquerIp(e.adresseIp),
    };
  }

  private async nommerMembres(evenements: EvenementAudit[]): Promise<Map<string, Auteur>> {
    const ids = evenements.flatMap((e) => [e.idMembre, e.idMembreApprobateur]).filter((id) => id !== null);
    const [membres, roles] = await Promise.all([
      MembreEquipe.findAll({ where: { idMembre: [...new Set(ids)] } }),
      Role.findAll(),
    ]);
    const noms = new Map(roles.map(({ idRole, nom }) => [idRole, nom]));
    return new Map(
      membres.map((m) => [m.idMembre, { nom: m.nomComplet, role: noms.get(m.idRole) ?? null }]),
    );
  }

  /** Initiale du prénom et nom : assez pour reconnaître un client sans exposer sa fiche. */
  private async nommerClients(evenements: EvenementAudit[]): Promise<Map<string, Auteur>> {
    const ids = evenements.map((e) => e.idUtilisateur).filter((id) => id !== null);
    const clients = await Utilisateur.findAll({ where: { idUtilisateur: [...new Set(ids)] } });
    return new Map(
      clients.map((c) => [c.idUtilisateur, { nom: `${c.prenom.charAt(0)}. ${c.nom}`, role: null }]),
    );
  }
}
