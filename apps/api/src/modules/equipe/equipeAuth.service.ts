import type { Sequelize, Transaction } from 'sequelize';
import { MembreEquipe } from '../../db/models';
import type { Coffre } from '../../lib/chiffrement';
import { ErreurMetier } from '../../lib/erreurs';
import { masquerEmail } from '../../lib/masquage';
import { verifierMotDePasse } from '../../lib/motDePasse';
import type { InfosRequete } from '../../lib/requete';
import type { TachesDeFond } from '../../lib/tachesDeFond';
import { transactionTracee } from '../../lib/transaction';
import { z } from '../../lib/zod';
import type { ServiceAudit } from '../audit/audit.service';
import type { ServiceCodes } from '../auth/codes.service';
import type { PreparationTotp, ServiceDoubleAuthentification } from '../auth/doubleAuthentification.service';
import type { ServiceMotsDePasse } from '../auth/motsDePasse.service';
import type { JetonsSession, ServiceSessions } from '../auth/sessions.service';
import type { ServiceTentatives } from '../auth/tentatives.service';
import type { Titulaire } from '../auth/titulaire';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import type { Messagerie } from '../notifications/messagerie';
import type { ServiceInvitations } from './invitations.service';

const USAGE_ETAPE = 'etape-equipe';
const DUREE_ETAPE_MS = 10 * 60_000;

const schemaJetonEtape = z.object({
  id: z.string(),
  etape: z.enum(['totp', 'activationTotp']),
  emisLe: z.number(),
});
type JetonEtape = z.infer<typeof schemaJetonEtape>;

export type ResultatConnexionEquipe =
  | { etape: 'totp'; jetonEtape: string; dateExpiration: Date }
  | { etape: 'activationTotp'; jetonEtape: string; dateExpiration: Date; preparation: PreparationTotp }
  | { etape: 'terminee'; jetons: JetonsSession; codesSecours?: string[] };

const etapeExpiree = () => new ErreurMetier(410, 'ETAPE_EXPIREE', 'Le délai est dépassé. Recommencez.');

export class ServiceAuthEquipe {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly coffre: Coffre,
    private readonly configuration: ServiceConfiguration,
    private readonly codes: ServiceCodes,
    private readonly tentatives: ServiceTentatives,
    private readonly sessions: ServiceSessions,
    private readonly motsDePasse: ServiceMotsDePasse,
    private readonly doubleAuthentification: ServiceDoubleAuthentification,
    private readonly invitations: ServiceInvitations,
    private readonly messagerie: Messagerie,
    private readonly taches: TachesDeFond,
    private readonly audit: ServiceAudit,
    private readonly urlWeb: string,
  ) {}

  async connecter(
    email: string,
    motDePasse: string,
    infos: InfosRequete,
  ): Promise<ResultatConnexionEquipe> {
    await this.tentatives.refuserIpBloquee(infos.adresseIp);
    return transactionTracee(this.sequelize, async (transaction) => {
      const membre = await MembreEquipe.findOne({
        where: { email },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const cible = this.cible(membre, email);
      const blocage = await this.tentatives.verifierBlocage(cible, infos, transaction);
      if (blocage) return blocage;
      const correct = await verifierMotDePasse(membre?.motDePasseHash, motDePasse);
      if (!membre || !correct || membre.statut === 'desactive') {
        return this.tentatives.echouer(cible, infos, 'motDePasse', transaction);
      }
      if (membre.statut === 'suspendu') {
        await this.tentatives.noter(cible, infos, 'compteSuspendu', transaction);
        return new ErreurMetier(
          403,
          'COMPTE_SUSPENDU',
          'Votre accès est suspendu. Contactez un Super administrateur.',
        );
      }
      if (membre.dateActivationTotp) return this.demanderTotp(membre);
      const estObligatoire = await this.configuration.lire('equipe.doubleAuthentificationObligatoire');
      if (estObligatoire || membre.statut === 'invite') return this.demanderActivation(membre);
      return this.ouvrirSession(membre, infos, transaction);
    });
  }

  async validerTotp(jeton: string, code: string, infos: InfosRequete): Promise<ResultatConnexionEquipe> {
    const contenu = this.ouvrirEtape(jeton, 'totp');
    return transactionTracee(this.sequelize, async (transaction) => {
      const membre = await this.verrouiller(contenu, transaction);
      const cible = this.cible(membre, membre.email);
      const blocage = await this.tentatives.verifierBlocage(cible, infos, transaction);
      if (blocage) return blocage;
      const titulaire: Titulaire = { type: 'equipe', id: membre.idMembre };
      if (!(await this.doubleAuthentification.verifier(titulaire, membre, code, transaction))) {
        return this.tentatives.echouer(cible, infos, 'codeInvalide', transaction);
      }
      return this.ouvrirSession(membre, infos, transaction);
    });
  }

  /** Lie l'application d'authentification à la première connexion, ou après une réinitialisation. */
  async activerTotp(
    jeton: string,
    jetonActivation: string,
    code: string,
    infos: InfosRequete,
  ): Promise<ResultatConnexionEquipe> {
    const contenu = this.ouvrirEtape(jeton, 'activationTotp');
    return transactionTracee(this.sequelize, async (transaction) => {
      const membre = await this.verrouiller(contenu, transaction);
      if (membre.dateActivationTotp) return etapeExpiree();
      const titulaire: Titulaire = { type: 'equipe', id: membre.idMembre };
      const codesSecours = await this.doubleAuthentification.activer(
        titulaire,
        membre,
        jetonActivation,
        code,
        transaction,
      );
      await membre.update({ statut: 'actif' }, { transaction });
      return { ...(await this.ouvrirSession(membre, infos, transaction)), codesSecours };
    });
  }

  async rejoindre(jeton: string, motDePasse: string, infos: InfosRequete): Promise<ResultatConnexionEquipe> {
    const motDePasseHash = await this.motsDePasse.validerEtHacher('equipe', motDePasse);
    return this.demanderActivation(await this.invitations.accepter(jeton, motDePasseHash, infos));
  }

  /** Traité après la réponse, qui ne révèle pas l'existence du compte. */
  demanderReinitialisation(email: string): void {
    this.taches.lancer('reinitialisationMotDePasseEquipe', async () => {
      const envoi = await this.sequelize.transaction(async (transaction) => {
        const membre = await MembreEquipe.findOne({
          where: { email, statut: ['actif', 'invite'] },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (!membre) return null;
        const titulaire: Titulaire = { type: 'equipe', id: membre.idMembre };
        if (!(await this.codes.peutEnvoyerLien(titulaire, transaction))) return null;
        return { membre, lien: await this.codes.emettreLien(titulaire, email, transaction) };
      });
      if (!envoi) return;
      const { membre, lien } = envoi;
      await this.messagerie.envoyer({
        modele: 'reinitialisationMotDePasse',
        destinataire: email,
        langue: membre.langue,
        idMembre: membre.idMembre,
        variables: {
          prenom: membre.nomComplet,
          lien: `${this.urlWeb}/admin/reinitialisation#jeton=${lien}`,
          minutes: String(await this.configuration.lire('motDePasse.lienValiditeMinutes')),
        },
      });
    });
  }

  /** N'ouvre pas de session : la validation en deux étapes reste exigée à la connexion. */
  async reinitialiserMotDePasse(jeton: string, motDePasse: string, infos: InfosRequete): Promise<void> {
    const motDePasseHash = await this.motsDePasse.validerEtHacher('equipe', motDePasse);
    const membre = await transactionTracee(this.sequelize, async (transaction) => {
      const titulaire = await this.codes.consommerLien('equipe', jeton, transaction);
      const membre =
        titulaire &&
        (await MembreEquipe.findByPk(titulaire.id, { transaction, lock: transaction.LOCK.UPDATE }));
      if (!titulaire || !membre || !['actif', 'invite'].includes(membre.statut)) {
        return new ErreurMetier(410, 'LIEN_EXPIRE', 'Ce lien a expiré ou a déjà été utilisé.');
      }
      await membre.update({ motDePasseHash, dateModificationMotDePasse: new Date() }, { transaction });
      await this.sessions.revoquer(titulaire, {}, transaction);
      await this.tracer('membre.motDePasseReinitialise', membre, infos, transaction);
      return membre;
    });
    this.annoncerMotDePasseModifie(membre);
  }

  annoncerMotDePasseModifie({ email, langue, idMembre, nomComplet }: MembreEquipe): void {
    this.taches.lancer('motDePasseModifieEquipe', () =>
      this.messagerie.envoyer({
        modele: 'motDePasseModifie',
        destinataire: email,
        langue,
        idMembre,
        variables: { prenom: nomComplet },
      }),
    );
  }

  private cible(membre: MembreEquipe | null, email: string) {
    return {
      titulaire: membre && ({ type: 'equipe', id: membre.idMembre } as const),
      identifiantMasque: masquerEmail(email),
      depuis: membre?.dateModificationMotDePasse ?? null,
    };
  }

  private async ouvrirSession(membre: MembreEquipe, infos: InfosRequete, transaction: Transaction) {
    const titulaire: Titulaire = { type: 'equipe', id: membre.idMembre };
    const jetons = await this.sessions.ouvrir(titulaire, infos, transaction);
    await membre.update({ dateDerniereConnexion: new Date() }, { transaction });
    await this.tentatives.noter(this.cible(membre, membre.email), infos, null, transaction);
    await this.tracer('membre.connexion', membre, infos, transaction);
    return { etape: 'terminee' as const, jetons };
  }

  private tracer(action: string, { idMembre }: MembreEquipe, infos: InfosRequete, transaction: Transaction) {
    return this.audit.enregistrer(
      { acteur: { type: 'membre', id: idMembre }, action, entite: 'membresEquipe', idEntite: idMembre, infos },
      transaction,
    );
  }

  private demanderTotp({ idMembre }: MembreEquipe): ResultatConnexionEquipe {
    return { etape: 'totp', ...this.sceller(idMembre, 'totp') };
  }

  private demanderActivation({ idMembre, email }: MembreEquipe): ResultatConnexionEquipe {
    return {
      etape: 'activationTotp',
      ...this.sceller(idMembre, 'activationTotp'),
      preparation: this.doubleAuthentification.preparer({ type: 'equipe', id: idMembre }, email),
    };
  }

  private sceller(id: string, etape: JetonEtape['etape']) {
    const dateExpiration = new Date(Date.now() + DUREE_ETAPE_MS);
    const contenu: JetonEtape = { id, etape, emisLe: Date.now() };
    return { jetonEtape: this.coffre.sceller(USAGE_ETAPE, contenu, dateExpiration), dateExpiration };
  }

  private ouvrirEtape(jeton: string, etape: JetonEtape['etape']): JetonEtape {
    const contenu = this.coffre.ouvrir(USAGE_ETAPE, jeton, schemaJetonEtape);
    if (contenu?.etape !== etape) throw etapeExpiree();
    return contenu;
  }

  private async verrouiller({ id, etape, emisLe }: JetonEtape, transaction: Transaction) {
    const membre = await MembreEquipe.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    const estAttendu = membre?.statut === 'actif' || (etape === 'activationTotp' && membre?.statut === 'invite');
    if (!membre || !estAttendu || emisLe < (membre.dateModificationMotDePasse?.getTime() ?? 0)) {
      throw etapeExpiree();
    }
    return membre;
  }
}
