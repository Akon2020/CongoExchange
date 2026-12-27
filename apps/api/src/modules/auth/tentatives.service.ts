import { Op, type Transaction } from 'sequelize';
import { AdresseIpBloquee, EvenementSecurite, TentativeConnexion } from '../../db/models';
import { ErreurMetier } from '../../lib/erreurs';
import type { InfosRequete } from '../../lib/requete';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import { cleTitulaire, type Titulaire } from './titulaire';

export type MotifEchec = 'motDePasse' | 'codeInvalide' | 'compteBloque' | 'compteSuspendu' | 'ipBloquee';

interface Cible {
  /** Null si l'email ne correspond à aucun compte. */
  titulaire: Titulaire | null;
  identifiantMasque: string;
  /** Les échecs antérieurs à un changement de mot de passe ne comptent plus. */
  depuis: Date | null;
}

/** Blocage temporaire après des échecs répétés, mot de passe et second facteur confondus. */
export class ServiceTentatives {
  constructor(private readonly configuration: ServiceConfiguration) {}

  async refuserIpBloquee(adresseIp: string): Promise<void> {
    const blocage = await AdresseIpBloquee.findOne({
      where: {
        adresseIp,
        dateDeblocage: null,
        dateExpiration: { [Op.or]: [null, { [Op.gt]: new Date() }] },
      },
    });
    if (blocage) throw new ErreurMetier(403, 'ACCES_REFUSE', 'Accès refusé depuis cette connexion.');
  }

  /** Nombre d'essais restants et, si le compte est bloqué, la fin du blocage. */
  private async etat({ titulaire, identifiantMasque, depuis }: Cible, ip: string, transaction: Transaction) {
    const [maximum, duree] = await Promise.all([
      this.configuration.lire('connexion.essaisMaximum'),
      this.configuration.lire('connexion.dureeBlocageMinutes'),
    ]);
    const debut = Math.max(Date.now() - duree * 60_000, depuis?.getTime() ?? 0);
    // Un email inconnu suit la même règle, par adresse IP : la réponse ne révèle pas l'absence de compte.
    const cle = titulaire
      ? cleTitulaire(titulaire)
      : { idUtilisateur: null, idMembre: null, identifiantSaisi: identifiantMasque, adresseIp: ip };
    const tentatives = await TentativeConnexion.findAll({
      where: {
        ...cle,
        dateCreation: { [Op.gte]: new Date(debut) },
        [Op.or]: [{ estReussie: true }, { motifEchec: ['motDePasse', 'codeInvalide'] }],
      },
      order: [['idTentative', 'DESC']],
      limit: maximum,
      transaction,
    });
    const reussite = tentatives.findIndex(({ estReussie }) => estReussie);
    const echecs = reussite === -1 ? tentatives : tentatives.slice(0, reussite);
    const essaisRestants = maximum - echecs.length;
    const dernier = echecs[0];
    const finBlocage =
      dernier && essaisRestants <= 0 ? new Date(dernier.dateCreation.getTime() + duree * 60_000) : null;
    return { essaisRestants, finBlocage, dureeBlocageMinutes: duree };
  }

  private erreurBlocage(finBlocage: Date, dureeBlocageMinutes: number): ErreurMetier {
    const secondes = Math.max(1, Math.ceil((finBlocage.getTime() - Date.now()) / 1000));
    return new ErreurMetier(
      429,
      'COMPTE_BLOQUE',
      "Trop d'essais. La connexion est bloquée temporairement.",
      { details: { secondesAvantDeblocage: secondes, dureeBlocageMinutes } },
    );
  }

  /** Renvoie l'erreur à propager si le compte est bloqué. */
  async verifierBlocage(cible: Cible, infos: InfosRequete, transaction: Transaction) {
    const { finBlocage, dureeBlocageMinutes } = await this.etat(cible, infos.adresseIp, transaction);
    if (!finBlocage) return null;
    await this.noter(cible, infos, 'compteBloque', transaction);
    return this.erreurBlocage(finBlocage, dureeBlocageMinutes);
  }

  /** Trace un échec et renvoie l'erreur à propager, avec le nombre d'essais restants. */
  async echouer(
    cible: Cible,
    infos: InfosRequete,
    motif: 'motDePasse' | 'codeInvalide',
    transaction: Transaction,
  ): Promise<ErreurMetier> {
    await this.noter(cible, infos, motif, transaction);
    const { essaisRestants, finBlocage, dureeBlocageMinutes } = await this.etat(
      cible,
      infos.adresseIp,
      transaction,
    );
    if (finBlocage) {
      await EvenementSecurite.create(
        {
          type: 'rafaleEchecs',
          gravite: cible.titulaire?.type === 'equipe' ? 'haute' : 'moyenne',
          ...(cible.titulaire ? cleTitulaire(cible.titulaire) : {}),
          adresseIp: infos.adresseIp,
        },
        { transaction },
      );
      return this.erreurBlocage(finBlocage, dureeBlocageMinutes);
    }
    const details = { essaisRestants, dureeBlocageMinutes };
    return motif === 'motDePasse'
      ? new ErreurMetier(401, 'IDENTIFIANTS_INVALIDES', 'Email ou mot de passe incorrect.', { details })
      : new ErreurMetier(401, 'CODE_INVALIDE', 'Code incorrect.', { details });
  }

  async noter(
    { titulaire, identifiantMasque }: Pick<Cible, 'titulaire' | 'identifiantMasque'>,
    infos: InfosRequete,
    motifEchec: MotifEchec | null,
    transaction: Transaction,
  ): Promise<void> {
    await TentativeConnexion.create(
      {
        ...(titulaire ? cleTitulaire(titulaire) : {}),
        identifiantSaisi: identifiantMasque,
        estReussie: motifEchec === null,
        motifEchec,
        adresseIp: infos.adresseIp,
        nomAppareil: infos.nomAppareil,
      },
      { transaction },
    );
  }
}
