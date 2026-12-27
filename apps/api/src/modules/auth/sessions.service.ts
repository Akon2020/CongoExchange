import { createHmac } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Op, type Sequelize, type Transaction } from 'sequelize';
import type { Env } from '../../config/env';
import { EvenementSecurite, MembreEquipe, Session, Utilisateur } from '../../db/models';
import { jetonAleatoire, sha256 } from '../../lib/chiffrement';
import { ErreurMetier } from '../../lib/erreurs';
import { estMobile, type InfosRequete } from '../../lib/requete';
import { transactionTracee } from '../../lib/transaction';
import { z } from '../../lib/zod';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import { cleTitulaire, type Titulaire } from './titulaire';

/** Durée d'un jeton d'accès. La session est relue à chaque requête : une révocation est immédiate. */
const DUREE_ACCES_S = 300;
/** Temps pendant lequel l'ancien jeton rend le même successeur : onglets simultanés, réponse perdue. */
const GRACE_ROTATION_MS = 30_000;
/** L'activité n'est réécrite qu'après ce délai, pour ne pas écrire à chaque requête. */
const PRECISION_ACTIVITE_MS = 30_000;
const JOUR_MS = 86_400_000;

export interface JetonsSession {
  jetonAcces: string;
  dateExpirationAcces: Date;
  jetonRafraichissement: string;
  dateExpirationSession: Date;
}

export interface SessionActive {
  idSession: string;
  titulaire: Titulaire;
}

const schemaCharge = z.object({ sid: z.string() });

const sessionExpiree = () =>
  new ErreurMetier(401, 'SESSION_EXPIREE', 'Votre session a expiré. Reconnectez-vous.');

export class ServiceSessions {
  constructor(
    private readonly env: Pick<Env, 'JWT_SECRET_ACCES' | 'JWT_SECRET_RAFRAICHISSEMENT'>,
    private readonly sequelize: Sequelize,
    private readonly configuration: ServiceConfiguration,
  ) {}

  async ouvrir(
    titulaire: Titulaire,
    infos: InfosRequete,
    transaction: Transaction,
    idAppareil?: string,
  ): Promise<JetonsSession> {
    const jours = await this.configuration.lire('sessions.dureeMaximaleJours');
    const jetonRafraichissement = jetonAleatoire();
    const maintenant = new Date();
    const dateExpiration = new Date(maintenant.getTime() + jours * JOUR_MS);
    const { idSession } = await Session.create(
      {
        ...cleTitulaire(titulaire),
        jetonRafraichissementHash: sha256(jetonRafraichissement),
        idAppareil: idAppareil ?? null,
        nomAppareil: infos.nomAppareil,
        plateforme: titulaire.type === 'equipe' ? 'backoffice' : infos.plateforme,
        versionApplication: infos.versionApplication,
        adresseIp: infos.adresseIp,
        dateDerniereActivite: maintenant,
        dateExpiration,
      },
      { transaction },
    );
    return {
      ...this.signerAcces(titulaire.type, idSession),
      jetonRafraichissement,
      dateExpirationSession: dateExpiration,
    };
  }

  /** Remplace le jeton de rafraîchissement. Réutiliser un ancien jeton hors délai révoque la session. */
  async rafraichir(type: Titulaire['type'], jeton: string, infos: InfosRequete): Promise<JetonsSession> {
    return transactionTracee(this.sequelize, async (transaction) => {
      const empreinte = sha256(jeton);
      const session = await Session.findOne({
        where: {
          [Op.or]: [{ jetonRafraichissementHash: empreinte }, { jetonPrecedentHash: empreinte }],
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const titulaire = session && this.titulaire(session);
      if (!session || !titulaire || titulaire.type !== type || !(await this.estValide(session))) {
        return sessionExpiree();
      }
      if (!(await this.estAutorise(titulaire, transaction))) return sessionExpiree();

      // Le successeur se calcule à partir du jeton : deux appels simultanés obtiennent le même.
      const suivant = createHmac('sha256', this.env.JWT_SECRET_RAFRAICHISSEMENT)
        .update(jeton)
        .digest('base64url');
      const maintenant = new Date();
      if (session.jetonPrecedentHash === empreinte) {
        const age = maintenant.getTime() - (session.dateRotation?.getTime() ?? 0);
        if (age > GRACE_ROTATION_MS) {
          await session.update({ dateRevocation: maintenant }, { transaction });
          await EvenementSecurite.create(
            {
              type: 'autre',
              gravite: 'haute',
              ...cleTitulaire(titulaire),
              adresseIp: infos.adresseIp,
              details: { motif: 'jetonRafraichissementReutilise', idSession: session.idSession },
            },
            { transaction },
          );
          return sessionExpiree();
        }
      } else {
        await session.update(
          {
            jetonRafraichissementHash: sha256(suivant),
            jetonPrecedentHash: empreinte,
            dateRotation: maintenant,
            dateDerniereActivite: maintenant,
            adresseIp: infos.adresseIp,
            versionApplication: infos.versionApplication,
          },
          { transaction },
        );
      }
      return {
        ...this.signerAcces(type, session.idSession),
        jetonRafraichissement: suivant,
        dateExpirationSession: session.dateExpiration,
      };
    });
  }

  /** Vérifie un jeton d'accès, puis l'état de la session en base. */
  async authentifier(type: Titulaire['type'], jetonAcces: string): Promise<SessionActive> {
    let charge: unknown;
    try {
      charge = jwt.verify(jetonAcces, this.env.JWT_SECRET_ACCES, { algorithms: ['HS256'], audience: type });
    } catch {
      throw new ErreurMetier(401, 'JETON_EXPIRE', 'Votre accès doit être renouvelé.');
    }
    const session = await Session.findByPk(schemaCharge.parse(charge).sid);
    const titulaire = session && this.titulaire(session);
    if (!session || !titulaire || titulaire.type !== type || !(await this.estValide(session))) {
      throw sessionExpiree();
    }
    if (Date.now() - session.dateDerniereActivite.getTime() > PRECISION_ACTIVITE_MS) {
      await session.update({ dateDerniereActivite: new Date() });
    }
    return { idSession: session.idSession, titulaire };
  }

  listerActives(titulaire: Titulaire): Promise<Session[]> {
    return Session.findAll({
      where: {
        ...cleTitulaire(titulaire),
        dateRevocation: null,
        dateExpiration: { [Op.gt]: new Date() },
      },
      order: [['dateDerniereActivite', 'DESC']],
    }).then(async (sessions) => {
      const valides = await Promise.all(sessions.map((session) => this.estValide(session)));
      return sessions.filter((_, rang) => valides[rang]);
    });
  }

  /** Révoque les sessions du titulaire : toutes, une seule, ou toutes sauf une. */
  async revoquer(
    titulaire: Titulaire,
    { seulement, sauf }: { seulement?: string; sauf?: string } = {},
    transaction?: Transaction,
  ): Promise<number> {
    const [nombre] = await Session.update(
      { dateRevocation: new Date() },
      {
        where: {
          ...cleTitulaire(titulaire),
          dateRevocation: null,
          ...(seulement ? { idSession: seulement } : {}),
          ...(sauf ? { idSession: { [Op.ne]: sauf } } : {}),
        },
        transaction,
      },
    );
    return nombre;
  }

  /** Déconnexion à partir du jeton de rafraîchissement, même si le jeton d'accès a expiré. */
  async fermer(jeton: string): Promise<void> {
    const empreinte = sha256(jeton);
    await Session.update(
      { dateRevocation: new Date() },
      {
        where: {
          dateRevocation: null,
          [Op.or]: [{ jetonRafraichissementHash: empreinte }, { jetonPrecedentHash: empreinte }],
        },
      },
    );
  }

  private signerAcces(type: Titulaire['type'], idSession: string) {
    return {
      jetonAcces: jwt.sign({ sid: idSession }, this.env.JWT_SECRET_ACCES, {
        algorithm: 'HS256',
        audience: type,
        expiresIn: DUREE_ACCES_S,
      }),
      dateExpirationAcces: new Date(Date.now() + DUREE_ACCES_S * 1000),
    };
  }

  private titulaire({ idUtilisateur, idMembre }: Session): Titulaire | null {
    if (idUtilisateur) return { type: 'client', id: idUtilisateur };
    return idMembre ? { type: 'equipe', id: idMembre } : null;
  }

  private async estValide(session: Session): Promise<boolean> {
    if (session.dateRevocation || session.dateExpiration.getTime() <= Date.now()) return false;
    // Sur mobile, l'application se verrouille elle-même (biométrie ou mot de passe) et garde sa session.
    if (estMobile(session.plateforme)) return true;
    const minutes = await this.configuration.lire(
      session.plateforme === 'backoffice'
        ? 'sessions.inactiviteEquipeMinutes'
        : 'sessions.inactiviteClientMinutes',
    );
    return Date.now() - session.dateDerniereActivite.getTime() <= minutes * 60_000;
  }

  private async estAutorise({ type, id }: Titulaire, transaction: Transaction): Promise<boolean> {
    const compte =
      type === 'client'
        ? await Utilisateur.findByPk(id, { attributes: ['statut'], transaction })
        : await MembreEquipe.findByPk(id, { attributes: ['statut'], transaction });
    return compte?.statut === 'actif';
  }
}
