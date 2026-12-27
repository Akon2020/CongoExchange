import { isDeepStrictEqual } from 'node:util';
import { Op, type Sequelize, type Transaction } from 'sequelize';
import {
  AdresseReserve,
  Devise,
  MembreEquipe,
  ModificationParametre,
  Parametre,
  TauxChange,
  Verrou,
} from '../../db/models';
import { ErreurMetier } from '../../lib/erreurs';
import type { InfosRequete } from '../../lib/requete';
import type { ServiceAudit } from '../audit/audit.service';
import type { Autorisations, ServicePermissions } from '../equipe/permissions.service';
import type { ServiceConfiguration } from './configuration.service';
import {
  corpsDemande,
  type Demande,
  type DemandeModification,
  type EntiteReferentiel,
} from './demandes.schema';
import { estCle, GROUPES, PARAMETRES, trouverIncoherence } from './parametres';
import { erreurValidation, lireLigne, REFERENTIELS, type Valeurs } from './referentiels';

const PARAMETRE = 'parametres';

/** Changement contrôlé, prêt à être enregistré. */
interface Projet {
  entite: string;
  idEntite: string | null;
  idParametre: string | null;
  nature: 'modification' | 'creation';
  section: string;
  libelle: string;
  ancienneValeur: Valeurs;
  nouvelleValeur: Valeurs;
  estSensible: boolean;
}

export interface FiltresModifications {
  statut?: ModificationParametre['statut'];
  curseur?: string;
  limite: number;
}

const introuvable = () => new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cet élément est introuvable.');

/** Valeur en base, écrite comme une valeur saisie (« 0.10 » et « 0.1 » sont égales). */
function valeurActuelle({ cle, valeur }: Parametre): unknown {
  const lecture = estCle(cle) ? PARAMETRES[cle].safeParse(valeur) : undefined;
  return lecture?.success ? lecture.data : valeur;
}

const memesValeurs = (a: Valeurs, b: Valeurs) => isDeepStrictEqual({ ...a }, { ...b });

/**
 * Seul chemin d'écriture des réglages. Un réglage simple s'applique aussitôt ; un réglage sensible
 * attend l'approbation d'une autre personne. Rien n'a d'effet sur les opérations déjà créées.
 */
export class ServiceModifications {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly configuration: ServiceConfiguration,
    private readonly permissions: ServicePermissions,
    private readonly audit: ServiceAudit,
  ) {}

  /** Tout est accepté ou rien : une seule erreur annule l'ensemble. */
  async demander(
    { motif, modifications, creations }: Demande,
    auteur: Autorisations,
    infos: InfosRequete,
    idModificationRestauree: string | null = null,
  ) {
    const lignes = await this.enSerie(async (transaction) => {
      const projets: Projet[] = [];
      for (const demande of modifications) {
        projets.push(
          demande.entite === PARAMETRE
            ? await this.projeterParametre(demande, auteur, transaction)
            : await this.projeterLigne(demande, auteur, transaction),
        );
      }
      for (const { entite, valeurs } of creations) {
        projets.push(await this.projeterCreation(entite, valeurs, auteur, transaction));
      }
      const cibles = projets.filter(({ idEntite }) => idEntite).map((p) => `${p.entite}:${p.idEntite}`);
      if (new Set(cibles).size < cibles.length) {
        throw new ErreurMetier(422, 'VALIDATION_ECHOUEE', 'Un même réglage est cité deux fois.');
      }
      await this.verifierCoherence(projets, transaction);

      const creees: ModificationParametre[] = [];
      for (const { estSensible, ...projet } of projets) {
        const modification = await ModificationParametre.create(
          { ...projet, motif, idMembreDemandeur: auteur.idMembre, idModificationRestauree },
          { transaction },
        );
        // Les colonnes laissées vides ne sont connues qu'après relecture.
        await modification.reload({ transaction });
        if (estSensible) {
          await this.tracer(modification, 'modificationDemandee', auteur.idMembre, infos, transaction);
        } else {
          const effets = await this.appliquer(modification, null, transaction);
          await this.tracer(modification, 'modificationAppliquee', auteur.idMembre, infos, transaction, effets);
        }
        creees.push(modification);
      }
      return creees;
    });
    return { donnees: await this.presenter(lignes) };
  }

  /** Règle des quatre yeux : contrôlée ici et par une contrainte de la base. */
  async approuver(id: string, approbateur: Autorisations, infos: InfosRequete) {
    return this.decider(id, async (modification, transaction) => {
      this.refuserSoiMeme(modification, approbateur);
      await this.reverifier(modification, transaction);
      const effets = await this.appliquer(modification, approbateur.idMembre, transaction);
      await this.tracer(modification, 'modificationApprouvee', approbateur.idMembre, infos, transaction, effets);
    });
  }

  async refuser(id: string, motifRefus: string, approbateur: Autorisations, infos: InfosRequete) {
    return this.decider(id, async (modification, transaction) => {
      this.refuserSoiMeme(modification, approbateur);
      await modification.update(
        {
          statut: 'refusee',
          motifRefus,
          idMembreApprobateur: approbateur.idMembre,
          dateDecision: new Date(),
        },
        { transaction },
      );
      await this.tracer(modification, 'modificationRefusee', approbateur.idMembre, infos, transaction);
    });
  }

  /** Seul le demandeur retire sa demande. */
  async annuler(id: string, { idMembre }: Autorisations, infos: InfosRequete) {
    return this.decider(id, async (modification, transaction) => {
      if (modification.idMembreDemandeur !== idMembre) {
        throw new ErreurMetier(403, 'ACTION_RESERVEE_AU_DEMANDEUR', 'Seul le demandeur peut annuler sa demande.');
      }
      await modification.update({ statut: 'annulee', dateDecision: new Date() }, { transaction });
      await this.tracer(modification, 'modificationAnnulee', idMembre, infos, transaction);
    });
  }

  /** Redemande les valeurs d'avant, avec les mêmes contrôles et la même approbation. */
  async restaurer(id: string, motif: string, auteur: Autorisations, infos: InfosRequete) {
    const modification = await ModificationParametre.findByPk(id);
    if (!modification) throw introuvable();
    const { entite, idEntite, idParametre, ancienneValeur } = modification;
    const parametre = idParametre ? await Parametre.findByPk(idParametre, { rejectOnEmpty: true }) : null;
    const demande = parametre
      ? { entite, cle: parametre.cle, valeur: ancienneValeur.valeur }
      : { entite, idEntite, valeurs: ancienneValeur };
    const lecture = corpsDemande.safeParse({ motif, modifications: [demande] });
    if (!this.estRestaurable(modification) || !lecture.success) {
      throw new ErreurMetier(409, 'RESTAURATION_IMPOSSIBLE', 'Cette modification ne peut pas être restaurée.');
    }
    return this.demander(lecture.data, auteur, infos, id);
  }

  /** Sans la permission de voir les moyens de paiement, leurs modifications sont absentes. */
  async lister({ statut, curseur, limite }: FiltresModifications, voitMoyensPaiement: boolean) {
    const lignes = await ModificationParametre.findAll({
      where: {
        ...(statut ? { statut } : {}),
        ...(voitMoyensPaiement ? {} : { section: { [Op.ne]: 'moyensPaiement' } }),
        ...(curseur ? { idModificationParametre: { [Op.lt]: curseur } } : {}),
      },
      order: [['idModificationParametre', 'DESC']],
      limit: limite + 1,
    });
    const page = lignes.slice(0, limite);
    return {
      donnees: await this.presenter(page),
      curseurSuivant: lignes.length > limite ? (page.at(-1)?.idModificationParametre ?? null) : null,
    };
  }

  /** Atteste qu'un envoi et une réception ont réussi avec cette adresse. Exigé avant de l'activer. */
  async attesterAdresse(idAdresseReserve: string, idMembre: string, infos: InfosRequete): Promise<void> {
    await this.enSerie(async (transaction) => {
      const adresse = await AdresseReserve.findByPk(idAdresseReserve, { transaction, lock: transaction.LOCK.UPDATE });
      if (!adresse) throw introuvable();
      const dateDerniereVerification = new Date();
      await adresse.update({ dateDerniereVerification }, { transaction });
      await this.audit.enregistrer(
        {
          acteur: { type: 'membre', id: idMembre },
          action: 'configuration.adresseTestee',
          entite: 'adressesReserve',
          idEntite: idAdresseReserve,
          apres: { adresse: adresse.adresse, dateDerniereVerification: dateDerniereVerification.toISOString() },
          infos,
        },
        transaction,
      );
    });
  }

  /** Une seule transaction de configuration à la fois, puis le cache est vidé. */
  private async enSerie<T>(traitement: (transaction: Transaction) => Promise<T>): Promise<T> {
    const resultat = await this.sequelize.transaction(async (transaction) => {
      await Verrou.findOne({
        where: { code: 'configuration' },
        transaction,
        lock: transaction.LOCK.UPDATE,
        rejectOnEmpty: true,
      });
      return traitement(transaction);
    });
    this.configuration.invalider();
    return resultat;
  }

  private async decider(
    id: string,
    traitement: (modification: ModificationParametre, transaction: Transaction) => Promise<void>,
  ) {
    const modification = await this.enSerie(async (transaction) => {
      const ligne = await ModificationParametre.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
      if (!ligne) throw introuvable();
      if (ligne.statut !== 'enAttente') {
        throw new ErreurMetier(409, 'STATUT_INCOMPATIBLE', 'Cette demande a déjà été traitée.');
      }
      await traitement(ligne, transaction);
      return ligne;
    });
    const [presentee] = await this.presenter([modification]);
    return presentee;
  }

  private refuserSoiMeme({ idMembreDemandeur }: ModificationParametre, { idMembre }: Autorisations): void {
    if (idMembreDemandeur === idMembre) {
      throw new ErreurMetier(
        403,
        'APPROBATION_PAR_LE_DEMANDEUR',
        'Une autre personne doit traiter votre demande.',
      );
    }
  }

  private async projeterParametre(
    { cle, valeur }: Extract<DemandeModification, { entite: 'parametres' }>,
    auteur: Autorisations,
    transaction: Transaction,
  ): Promise<Projet> {
    const parametre = await Parametre.findOne({
      where: { cle, portee: 'global' },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const groupe = parametre && GROUPES[parametre.groupe];
    if (!groupe || !estCle(cle)) throw erreurValidation(cle, 'Ce paramètre est inconnu');
    this.permissions.verifier(auteur, groupe.permission, 'complet');
    const lecture = PARAMETRES[cle].safeParse(valeur);
    if (!lecture.success) {
      throw erreurValidation(cle, lecture.error.issues[0]?.message ?? 'Valeur invalide');
    }
    if (cle === 'affichage.deviseDefaut') {
      const devise = await Devise.findOne({ where: { code: String(lecture.data), estActive: true }, transaction });
      if (!devise) throw erreurValidation(cle, 'Cette devise est inconnue');
    }
    const projet = {
      entite: PARAMETRE,
      idEntite: parametre.idParametre,
      idParametre: parametre.idParametre,
      nature: 'modification' as const,
      section: groupe.section,
      libelle: parametre.libelle,
      ancienneValeur: { valeur: valeurActuelle(parametre) },
      nouvelleValeur: { valeur: lecture.data },
      estSensible: parametre.estSensible,
    };
    await this.verifierNouveaute(projet, transaction);
    return projet;
  }

  private async projeterLigne(
    { entite, idEntite, valeurs }: Exclude<DemandeModification, { entite: 'parametres' }>,
    auteur: Autorisations,
    transaction: Transaction,
  ): Promise<Projet> {
    const { permission, section, nommer } = REFERENTIELS[entite];
    this.permissions.verifier(auteur, permission, 'complet');
    const ligne = await lireLigne(entite, idEntite, transaction);
    if (!ligne) throw introuvable();
    const changees = Object.entries(valeurs).filter(([champ, valeur]) => valeur !== undefined && ligne[champ] !== valeur);
    const nouvelleValeur: Valeurs = Object.fromEntries(changees);
    const projet = {
      entite,
      idEntite,
      idParametre: null,
      nature: 'modification' as const,
      section,
      libelle: await nommer(ligne, transaction),
      ancienneValeur: Object.fromEntries(changees.map(([champ]) => [champ, ligne[champ]])),
      nouvelleValeur,
      estSensible: true,
    };
    await this.verifierNouveaute(projet, transaction);
    await this.verifierLigne(entite, idEntite, ligne, nouvelleValeur, transaction);
    return projet;
  }

  private async projeterCreation(
    entite: EntiteReferentiel,
    valeurs: Valeurs,
    auteur: Autorisations,
    transaction: Transaction,
  ): Promise<Projet> {
    const { permission, section, nommer, initiales } = REFERENTIELS[entite];
    this.permissions.verifier(auteur, permission, 'complet');
    const nouvelleValeur = { ...valeurs, ...initiales };
    await this.verifierLigne(entite, null, {}, nouvelleValeur, transaction);
    return {
      entite,
      idEntite: null,
      idParametre: null,
      nature: 'creation',
      section,
      libelle: await nommer(nouvelleValeur, transaction),
      ancienneValeur: {},
      nouvelleValeur,
      estSensible: true,
    };
  }

  /** Une demande en attente bloque les autres sur le même réglage : l'approbateur voit la bonne valeur. */
  private async verifierNouveaute(projet: Projet, transaction: Transaction): Promise<void> {
    const { entite, idEntite, libelle, ancienneValeur, nouvelleValeur } = projet;
    if (memesValeurs(ancienneValeur, nouvelleValeur)) {
      throw new ErreurMetier(409, 'AUCUN_CHANGEMENT', `Cette valeur est déjà en place : ${libelle}.`);
    }
    const enAttente = await ModificationParametre.count({
      where: { entite, idEntite, statut: 'enAttente' },
      transaction,
    });
    if (enAttente > 0) {
      throw new ErreurMetier(
        409,
        'MODIFICATION_EN_ATTENTE',
        `Une demande attend déjà une approbation : ${libelle}.`,
      );
    }
  }

  private async verifierLigne(
    entite: EntiteReferentiel,
    idEntite: string | null,
    actuelle: Valeurs,
    changements: Valeurs,
    transaction: Transaction,
  ): Promise<void> {
    const { modele, references = {}, unicite = [], verifier } = REFERENTIELS[entite];
    if (!idEntite) {
      for (const [champ, reference] of Object.entries(references)) {
        const existe = await reference.findByPk(String(changements[champ]), { transaction });
        if (!existe) throw erreurValidation(champ, 'Cet élément est inconnu');
      }
      const where = Object.fromEntries(unicite.map((champ) => [champ, String(changements[champ])]));
      if ((await modele.count({ where, transaction })) > 0) {
        throw new ErreurMetier(409, 'ELEMENT_EXISTANT', 'Cet élément existe déjà.');
      }
    }
    await verifier?.({ idEntite, ligne: { ...actuelle, ...changements }, changements }, transaction);
  }

  /** Contrôle les paramètres liés entre eux, comme s'ils étaient déjà appliqués. */
  private async verifierCoherence(
    projets: Pick<Projet, 'entite' | 'idParametre' | 'nouvelleValeur'>[],
    transaction: Transaction,
  ): Promise<void> {
    const demandes = new Map(projets.map((p) => [p.idParametre, p.nouvelleValeur.valeur]));
    demandes.delete(null);
    if (demandes.size === 0) return;
    const parametres = await Parametre.findAll({ where: { portee: 'global' }, transaction });
    const valeurs = new Map(
      parametres.map((p) => [p.cle, demandes.has(p.idParametre) ? demandes.get(p.idParametre) : p.valeur]),
    );
    const cle = trouverIncoherence(valeurs);
    if (cle) throw erreurValidation(cle, 'Le minimum ou le début doit précéder le maximum ou la fin');
  }

  /** Entre la demande et l'approbation, la valeur ou les règles ont pu changer. */
  private async reverifier(modification: ModificationParametre, transaction: Transaction): Promise<void> {
    const { entite, idEntite, idParametre, ancienneValeur, nouvelleValeur } = modification;
    if (idParametre) {
      const parametre = await Parametre.findByPk(idParametre, {
        transaction,
        lock: transaction.LOCK.UPDATE,
        rejectOnEmpty: true,
      });
      this.verifierInchangee(ancienneValeur, { valeur: valeurActuelle(parametre) });
      await this.verifierCoherence([modification], transaction);
      return;
    }
    const table = entite as EntiteReferentiel;
    const ligne = idEntite ? await lireLigne(table, idEntite, transaction) : {};
    if (!ligne) throw introuvable();
    const actuelle = Object.fromEntries(Object.keys(ancienneValeur).map((champ) => [champ, ligne[champ]]));
    this.verifierInchangee(ancienneValeur, actuelle);
    await this.verifierLigne(table, idEntite, ligne, nouvelleValeur, transaction);
  }

  private verifierInchangee(ancienne: Valeurs, actuelle: Valeurs): void {
    if (!memesValeurs(ancienne, actuelle)) {
      throw new ErreurMetier(
        409,
        'VALEUR_CHANGEE',
        'La valeur a changé depuis cette demande. Refusez-la et faites une nouvelle demande.',
      );
    }
  }

  /** Écrit les valeurs demandées. Renvoie les effets sur d'autres lignes, pour le journal d'audit. */
  private async appliquer(
    modification: ModificationParametre,
    idMembreApprobateur: string | null,
    transaction: Transaction,
  ): Promise<Valeurs> {
    const { entite, idParametre, nouvelleValeur, idMembreDemandeur } = modification;
    const maintenant = new Date();
    let { idEntite } = modification;
    let effets: Valeurs = {};
    if (idParametre) {
      const { valeur } = nouvelleValeur;
      const parametre = await Parametre.findByPk(idParametre, { transaction, rejectOnEmpty: true });
      await parametre.update(
        {
          // Sequelize écrirait NULL, que la colonne refuse, au lieu du null de JSON.
          valeur: valeur === null ? this.sequelize.literal("CAST('null' AS JSON)") : valeur,
          version: parametre.version + 1,
          dateEffet: maintenant,
          idMembreModificateur: idMembreDemandeur,
        },
        { transaction },
      );
    } else if (entite === 'devises' && idEntite) {
      await TauxChange.create(
        {
          idDevise: idEntite,
          unitesParUsd: String(nouvelleValeur.unitesParUsd),
          dateEffet: maintenant,
          idMembreAuteur: idMembreDemandeur,
        },
        { transaction },
      );
    } else {
      const { modele, cle, completer } = REFERENTIELS[entite as EntiteReferentiel];
      if (idEntite) {
        await modele.update(nouvelleValeur, { where: { [cle]: idEntite }, transaction });
      } else {
        idEntite = String((await modele.create(nouvelleValeur, { transaction })).get(cle));
      }
      const ligne = await lireLigne(entite as EntiteReferentiel, idEntite, transaction);
      effets = (await completer?.(idEntite, ligne ?? {}, transaction)) ?? {};
    }
    await modification.update(
      { statut: 'appliquee', idEntite, idMembreApprobateur, dateEffet: maintenant, dateDecision: maintenant },
      { transaction },
    );
    return effets;
  }

  private async tracer(
    modification: ModificationParametre,
    action: string,
    idActeur: string,
    infos: InfosRequete,
    transaction: Transaction,
    effets: Valeurs = {},
  ): Promise<void> {
    const { entite, idEntite, libelle, ancienneValeur, nouvelleValeur, motif, motifRefus } = modification;
    const masques = entite === PARAMETRE ? [] : (REFERENTIELS[entite as EntiteReferentiel].champsMasques ?? []);
    const masquer = (valeurs: Valeurs) =>
      Object.fromEntries(
        Object.entries(valeurs).map(([champ, valeur]) => [champ, masques.includes(champ) ? '•••' : valeur]),
      );
    await this.audit.enregistrer(
      {
        acteur: { type: 'membre', id: idActeur },
        action: `configuration.${action}`,
        entite,
        idEntite: idEntite ?? undefined,
        avant: modification.nature === 'creation' ? undefined : { libelle, ...masquer(ancienneValeur) },
        apres: { libelle, ...masquer(nouvelleValeur), ...effets },
        motif: motifRefus ?? motif,
        idMembreApprobateur: modification.idMembreApprobateur ?? undefined,
        infos,
      },
      transaction,
    );
  }

  private estRestaurable({ statut, nature, ancienneValeur }: ModificationParametre): boolean {
    // Un premier taux de change n'a pas de valeur d'avant.
    return statut === 'appliquee' && nature === 'modification' && ancienneValeur.unitesParUsd !== null;
  }

  private async presenter(lignes: ModificationParametre[]) {
    const idsMembres = lignes.flatMap((l) => [l.idMembreDemandeur, l.idMembreApprobateur]);
    const idsParametres = lignes.map(({ idParametre }) => idParametre);
    const [membres, parametres] = await Promise.all([
      MembreEquipe.findAll({
        attributes: ['idMembre', 'nomComplet'],
        where: { idMembre: [...new Set(idsMembres)].filter((id) => id !== null) },
      }),
      Parametre.findAll({
        attributes: ['idParametre', 'cle', 'typeValeur', 'unite'],
        where: { idParametre: [...new Set(idsParametres)].filter((id) => id !== null) },
      }),
    ]);
    const noms = new Map(membres.map(({ idMembre, nomComplet }) => [idMembre, nomComplet]));
    const parId = new Map(parametres.map((parametre) => [parametre.idParametre, parametre]));
    return lignes.map((l) => {
      const parametre = l.idParametre ? parId.get(l.idParametre) : undefined;
      return {
        idModification: l.idModificationParametre,
        entite: l.entite,
        idEntite: l.idEntite,
        nature: l.nature,
        section: l.section,
        libelle: l.libelle,
        parametre: parametre
          ? { cle: parametre.cle, typeValeur: parametre.typeValeur, unite: parametre.unite }
          : null,
        avant: l.ancienneValeur,
        apres: l.nouvelleValeur,
        motif: l.motif,
        statut: l.statut,
        demandeur: { idMembre: l.idMembreDemandeur, nom: noms.get(l.idMembreDemandeur) ?? '' },
        approbateur: l.idMembreApprobateur
          ? { idMembre: l.idMembreApprobateur, nom: noms.get(l.idMembreApprobateur) ?? '' }
          : null,
        motifRefus: l.motifRefus,
        idModificationRestauree: l.idModificationRestauree,
        estRestaurable: this.estRestaurable(l),
        dateCreation: l.dateCreation,
        dateDecision: l.dateDecision,
      };
    });
  }
}
