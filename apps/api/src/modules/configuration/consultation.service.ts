import { QueryTypes, type Sequelize } from 'sequelize';
import {
  AdresseReserve,
  CompteMarchand,
  Cryptomonnaie,
  CryptoReseau,
  Devise,
  MembreEquipe,
  NiveauVerification,
  OperateurMobileMoney,
  OperateurPays,
  Parametre,
  Pays,
  Reseau,
  VersionApplication,
} from '../../db/models';
import { normaliserDecimal } from '../../lib/argent';
import { GROUPES } from './parametres';

interface LigneTaux {
  idDevise: string;
  unitesParUsd: string;
  dateEffet: Date;
  idMembreAuteur: string | null;
}

const montant = (valeur: string | null) => valeur && normaliserDecimal(valeur);

function grouper<T>(lignes: T[], cle: (ligne: T) => string): Map<string, T[]> {
  const groupes = new Map<string, T[]>();
  for (const ligne of lignes) {
    const groupe = groupes.get(cle(ligne));
    if (groupe) groupe.push(ligne);
    else groupes.set(cle(ligne), [ligne]);
  }
  return groupes;
}

/** Lecture des réglages et des référentiels, pour le back-office et pour les clients. */
export class ServiceConsultation {
  constructor(private readonly sequelize: Sequelize) {}

  async listerParametres() {
    const parametres = await Parametre.findAll({
      where: { portee: 'global' },
      order: [['idParametre', 'ASC']],
    });
    const noms = await this.nommerMembres(parametres.map((p) => p.idMembreModificateur));
    return parametres.map((p) => ({
      idParametre: p.idParametre,
      cle: p.cle,
      valeur: p.valeur,
      typeValeur: p.typeValeur,
      unite: p.unite,
      groupe: p.groupe,
      section: GROUPES[p.groupe]?.section ?? 'parametresGeneraux',
      libelle: p.libelle,
      description: p.description,
      estSensible: p.estSensible,
      estPublic: p.estPublic,
      version: p.version,
      dateEffet: p.dateEffet,
      modificateur: p.idMembreModificateur ? (noms.get(p.idMembreModificateur) ?? null) : null,
    }));
  }

  /** Devises et taux en vigueur. `unitesParUsd` est vide tant qu'aucun taux n'est saisi. */
  async listerDevises() {
    const [devises, taux] = await Promise.all([
      Devise.findAll({ order: [['idDevise', 'ASC']] }),
      this.lireTauxEnVigueur(),
    ]);
    const parDevise = new Map(taux.map((ligne) => [String(ligne.idDevise), ligne]));
    const noms = await this.nommerMembres(taux.map((ligne) => ligne.idMembreAuteur));
    return devises.map(({ idDevise, code, nom, symbole, decimales, estActive }) => {
      const ligne = parDevise.get(idDevise);
      return {
        idDevise,
        code,
        nom,
        symbole,
        decimales,
        estActive,
        unitesParUsd: ligne ? normaliserDecimal(ligne.unitesParUsd) : null,
        dateEffet: ligne?.dateEffet ?? null,
        auteur: ligne?.idMembreAuteur ? (noms.get(String(ligne.idMembreAuteur)) ?? null) : null,
      };
    });
  }

  async listerDevisesPubliques() {
    const devises = await this.listerDevises();
    return devises
      .filter(({ estActive }) => estActive)
      .map(({ code, nom, symbole, decimales, unitesParUsd }) => ({ code, nom, symbole, decimales, unitesParUsd }));
  }

  /** Pays et opérateurs, actifs ou non. `comptesMarchands` est vide (`null`) sans la permission de les voir. */
  async listerPays(voitComptes: boolean) {
    const [pays, devises, liens, operateurs, comptes] = await Promise.all([
      Pays.findAll({ order: [['ordreAffichage', 'ASC']] }),
      Devise.findAll(),
      OperateurPays.findAll({
        order: [
          ['ordreAffichage', 'ASC'],
          ['idOperateurPays', 'ASC'],
        ],
      }),
      OperateurMobileMoney.findAll(),
      voitComptes ? CompteMarchand.findAll({ order: [['idCompteMarchand', 'ASC']] }) : [],
    ]);
    const codes = new Map(devises.map(({ idDevise, code }) => [idDevise, code]));
    const catalogue = new Map(operateurs.map((operateur) => [operateur.idOperateur, operateur]));
    const liensParPays = grouper(liens, ({ idPays }) => idPays);
    const comptesParLien = grouper(comptes, ({ idOperateurPays }) => idOperateurPays);
    return pays.map((p) => ({
      idPays: p.idPays,
      codeIso2: p.codeIso2,
      nom: p.nom,
      indicatifTelephonique: p.indicatifTelephonique,
      region: p.region,
      codeDevise: codes.get(p.idDeviseLocale) ?? '',
      estActif: p.estActif,
      inscriptionsOuvertes: p.inscriptionsOuvertes,
      operateurs: (liensParPays.get(p.idPays) ?? []).map((lien) => ({
        idOperateurPays: lien.idOperateurPays,
        idOperateur: lien.idOperateur,
        code: catalogue.get(lien.idOperateur)?.code ?? '',
        nom: catalogue.get(lien.idOperateur)?.nom ?? '',
        couleurMarque: catalogue.get(lien.idOperateur)?.couleurMarque ?? null,
        montantMinimum: montant(lien.montantMinimum),
        montantMaximum: montant(lien.montantMaximum),
        instructionsPaiement: lien.instructionsPaiement,
        estActif: lien.estActif,
        ordreAffichage: lien.ordreAffichage,
        comptesMarchands: voitComptes
          ? (comptesParLien.get(lien.idOperateurPays) ?? []).map((compte) => ({
              idCompteMarchand: compte.idCompteMarchand,
              numero: compte.numero,
              nomTitulaire: compte.nomTitulaire,
              seuilAlerte: montant(compte.seuilAlerte),
              estActif: compte.estActif,
            }))
          : null,
      })),
    }));
  }

  /** Sans numéro marchand ni instructions : ils ne sont montrés qu'au client qui paie un ordre. */
  async listerPaysPublics() {
    const pays = await this.listerPays(false);
    return pays
      .filter(({ estActif }) => estActif)
      .map(({ codeIso2, nom, indicatifTelephonique, region, codeDevise, inscriptionsOuvertes, operateurs }) => ({
        codeIso2,
        nom,
        indicatifTelephonique,
        region,
        codeDevise,
        inscriptionsOuvertes,
        operateurs: operateurs
          .filter(({ estActif }) => estActif)
          .map(({ code, nom: nomOperateur, couleurMarque, montantMinimum, montantMaximum }) => ({
            code,
            nom: nomOperateur,
            couleurMarque,
            montantMinimum,
            montantMaximum,
          })),
      }));
  }

  async listerOperateurs() {
    const operateurs = await OperateurMobileMoney.findAll({ order: [['nom', 'ASC']] });
    return operateurs.map(({ idOperateur, code, nom, couleurMarque }) => ({ idOperateur, code, nom, couleurMarque }));
  }

  /** Cryptos et réseaux, actifs ou non. `adressesReserve` est vide (`null`) sans la permission de les voir. */
  async listerCryptos(voitAdresses: boolean) {
    const [cryptos, liens, reseaux, adresses] = await Promise.all([
      Cryptomonnaie.findAll({ order: [['ordreAffichage', 'ASC'], ['idCrypto', 'ASC']] }),
      CryptoReseau.findAll({ order: [['idCryptoReseau', 'ASC']] }),
      Reseau.findAll(),
      voitAdresses ? AdresseReserve.findAll({ order: [['idAdresseReserve', 'ASC']] }) : [],
    ]);
    const parId = new Map(reseaux.map((reseau) => [reseau.idReseau, reseau]));
    const liensParCrypto = grouper(liens, ({ idCrypto }) => idCrypto);
    const adressesParLien = grouper(adresses, ({ idCryptoReseau }) => idCryptoReseau);
    return cryptos.map((c) => ({
      idCrypto: c.idCrypto,
      symbole: c.symbole,
      nom: c.nom,
      decimales: c.decimales,
      achatActif: c.achatActif,
      venteActive: c.venteActive,
      depotActif: c.depotActif,
      retraitActif: c.retraitActif,
      ordreAffichage: c.ordreAffichage,
      identifiantCours: c.identifiantCours,
      reseaux: (liensParCrypto.get(c.idCrypto) ?? []).map((lien) => ({
        idCryptoReseau: lien.idCryptoReseau,
        idReseau: lien.idReseau,
        code: parId.get(lien.idReseau)?.code ?? '',
        nom: parId.get(lien.idReseau)?.nom ?? '',
        adresseContrat: lien.adresseContrat,
        confirmationsRequises: lien.confirmationsRequises,
        depotMinimum: normaliserDecimal(lien.depotMinimum),
        fraisRetraitReseau: normaliserDecimal(lien.fraisRetraitReseau),
        estActif: lien.estActif,
        adressesReserve: voitAdresses
          ? (adressesParLien.get(lien.idCryptoReseau) ?? []).map((adresse) => ({
              idAdresseReserve: adresse.idAdresseReserve,
              adresse: adresse.adresse,
              libelle: adresse.libelle,
              estActive: adresse.estActive,
              dateDerniereVerification: adresse.dateDerniereVerification,
            }))
          : null,
      })),
    }));
  }

  /** Cryptos ouvertes à au moins une opération. Un réseau fermé reste annoncé. */
  async listerCryptosPubliques() {
    const cryptos = await this.listerCryptos(false);
    return cryptos
      .filter((c) => c.achatActif || c.venteActive || c.depotActif || c.retraitActif)
      .map((c) => ({
        symbole: c.symbole,
        nom: c.nom,
        decimales: c.decimales,
        achatActif: c.achatActif,
        venteActive: c.venteActive,
        depotActif: c.depotActif,
        retraitActif: c.retraitActif,
        reseaux: c.reseaux.map(
          ({ code, nom, confirmationsRequises, depotMinimum, fraisRetraitReseau, estActif }) => ({
            code,
            nom,
            confirmationsRequises,
            depotMinimum,
            fraisRetraitReseau,
            estActif,
          }),
        ),
      }));
  }

  async listerReseaux() {
    const reseaux = await Reseau.findAll({ order: [['nom', 'ASC']] });
    return reseaux.map(({ idReseau, code, nom, urlExplorateur }) => ({ idReseau, code, nom, urlExplorateur }));
  }

  async listerNiveaux() {
    const niveaux = await NiveauVerification.findAll({ order: [['niveau', 'ASC']] });
    return niveaux.map((n) => ({
      idNiveauVerification: n.idNiveauVerification,
      niveau: n.niveau,
      libelle: n.libelle,
      conditions: n.conditions,
      plafondAchatJourUsd: normaliserDecimal(n.plafondAchatJourUsd),
      plafondRetraitJourUsdt: normaliserDecimal(n.plafondRetraitJourUsdt),
    }));
  }

  async listerNiveauxPublics() {
    return (await this.listerNiveaux()).map(
      ({ niveau, libelle, conditions, plafondAchatJourUsd, plafondRetraitJourUsdt }) => ({
        niveau,
        libelle,
        conditions,
        plafondAchatJourUsd,
        plafondRetraitJourUsdt,
      }),
    );
  }

  /** Dernière version publiée sur chaque store, avec ses nouveautés. */
  async lireVersionsMobiles() {
    const lire = async (application: 'android' | 'ios') => {
      const version = await VersionApplication.findOne({
        where: { application, statut: 'deployee' },
        order: [['dateDeploiement', 'DESC']],
      });
      return version && { numeroVersion: version.numeroVersion, notes: version.notes };
    };
    const [android, ios] = await Promise.all([lire('android'), lire('ios')]);
    return { android, ios };
  }

  private lireTauxEnVigueur(): Promise<LigneTaux[]> {
    // Dans une requête écrite à la main, Sequelize perd les millisecondes et le fuseau UTC d'une date.
    const maintenant = new Date().toISOString().slice(0, -1);
    return this.sequelize.query<LigneTaux>(
      `SELECT idDevise, unitesParUsd, dateEffet, idMembreAuteur FROM (
         SELECT t.*, ROW_NUMBER() OVER (PARTITION BY idDevise ORDER BY dateEffet DESC, idTauxChange DESC) AS rang
         FROM tauxChange t WHERE dateEffet <= :maintenant
       ) AS historique WHERE rang = 1`,
      { type: QueryTypes.SELECT, replacements: { maintenant } },
    );
  }

  private async nommerMembres(ids: (string | null)[]): Promise<Map<string, string>> {
    const presents = [...new Set(ids)].filter((id) => id !== null);
    if (presents.length === 0) return new Map();
    const membres = await MembreEquipe.findAll({
      attributes: ['idMembre', 'nomComplet'],
      where: { idMembre: presents },
    });
    return new Map(membres.map(({ idMembre, nomComplet }) => [idMembre, nomComplet]));
  }
}
