import { randomInt } from 'node:crypto';
import type { Transaction } from 'sequelize';
import { CodeSecours, Utilisateur, type MembreEquipe } from '../../db/models';
import type { Coffre } from '../../lib/chiffrement';
import { ErreurMetier } from '../../lib/erreurs';
import { adresseTotp, genererSecretTotp, verifierTotp } from '../../lib/totp';
import { z } from '../../lib/zod';
import { cleTitulaire, type Titulaire } from './titulaire';

export const NOMBRE_CODES_SECOURS = 8;
// Sans I, L, O, U, 0 ni 1, faciles à confondre.
const ALPHABET_SECOURS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
const DUREE_PREPARATION_MS = 10 * 60_000;
const USAGE_SECOURS = 'codes-secours';
const USAGE_ACTIVATION = 'activation-totp';

const schemaActivation = z.object({ type: z.enum(['client', 'equipe']), id: z.string(), secret: z.string() });

export type Compte = Utilisateur | MembreEquipe;

export interface PreparationTotp {
  secret: string;
  /** Adresse otpauth:// à afficher en QR code. */
  adresse: string;
  jetonActivation: string;
}

type EtatTotp = Partial<Pick<Compte, 'totpSecretChiffre' | 'dateActivationTotp' | 'dernierPasTotp'>>;

async function modifier(compte: Compte, etat: EtatTotp, transaction: Transaction): Promise<void> {
  if (compte instanceof Utilisateur) await compte.update(etat, { transaction });
  else await compte.update(etat, { transaction });
}

/** Application d'authentification (TOTP) et codes de secours, pour les clients et l'équipe. */
export class ServiceDoubleAuthentification {
  constructor(private readonly coffre: Coffre) {}

  private usageSecret = ({ type, id }: Titulaire) => `totp/${type}/${id}`;

  /** Rien n'est écrit en base avant la vérification du premier code : le secret voyage scellé. */
  preparer(titulaire: Titulaire, email: string): PreparationTotp {
    const secret = genererSecretTotp();
    const emetteur = titulaire.type === 'client' ? 'Congo Exchange' : 'Congo Exchange Back-office';
    return {
      secret,
      adresse: adresseTotp(secret, emetteur, email),
      jetonActivation: this.coffre.sceller(
        USAGE_ACTIVATION,
        { ...titulaire, secret },
        new Date(Date.now() + DUREE_PREPARATION_MS),
      ),
    };
  }

  /** Lie l'application après un premier code correct, et renvoie de nouveaux codes de secours. */
  async activer(
    titulaire: Titulaire,
    compte: Compte,
    jetonActivation: string,
    code: string,
    transaction: Transaction,
  ): Promise<string[]> {
    const preparation = this.coffre.ouvrir(USAGE_ACTIVATION, jetonActivation, schemaActivation);
    if (!preparation || preparation.type !== titulaire.type || preparation.id !== titulaire.id) {
      throw new ErreurMetier(410, 'ETAPE_EXPIREE', 'Le délai est dépassé. Recommencez.');
    }
    const pas = verifierTotp(preparation.secret, code, null);
    if (pas === null) throw new ErreurMetier(422, 'CODE_INVALIDE', 'Code incorrect.');
    await modifier(
      compte,
      {
        totpSecretChiffre: this.coffre.chiffrer(this.usageSecret(titulaire), preparation.secret),
        dateActivationTotp: new Date(),
        dernierPasTotp: String(pas),
      },
      transaction,
    );
    return this.regenererCodesSecours(titulaire, transaction);
  }

  async desactiver(titulaire: Titulaire, compte: Compte, transaction: Transaction): Promise<void> {
    await modifier(
      compte,
      { totpSecretChiffre: null, dateActivationTotp: null, dernierPasTotp: null },
      transaction,
    );
    await CodeSecours.destroy({ where: cleTitulaire(titulaire), transaction });
  }

  /** Accepte un code de l'application ou un code de secours, chacun une seule fois. */
  async verifier(
    titulaire: Titulaire,
    compte: Compte,
    saisie: string,
    transaction: Transaction,
  ): Promise<'application' | 'codeSecours' | null> {
    if (!compte.totpSecretChiffre || !compte.dateActivationTotp) return null;
    if (/^\d{6}$/.test(saisie)) {
      const secret = this.coffre.dechiffrer(this.usageSecret(titulaire), compte.totpSecretChiffre);
      const dernierPas = compte.dernierPasTotp === null ? null : Number(compte.dernierPasTotp);
      const pas = verifierTotp(secret, saisie, dernierPas);
      if (pas === null) return null;
      await modifier(compte, { dernierPasTotp: String(pas) }, transaction);
      return 'application';
    }
    const [nombre] = await CodeSecours.update(
      { dateUtilisation: new Date() },
      {
        where: {
          ...cleTitulaire(titulaire),
          codeHash: this.empreinteSecours(saisie),
          dateUtilisation: null,
        },
        transaction,
      },
    );
    return nombre === 1 ? 'codeSecours' : null;
  }

  async regenererCodesSecours(titulaire: Titulaire, transaction: Transaction): Promise<string[]> {
    const codes = Array.from({ length: NOMBRE_CODES_SECOURS }, () => {
      const lettres = Array.from({ length: 8 }, () =>
        ALPHABET_SECOURS.charAt(randomInt(ALPHABET_SECOURS.length)),
      ).join('');
      return `${lettres.slice(0, 4)}-${lettres.slice(4)}`;
    });
    await CodeSecours.destroy({ where: cleTitulaire(titulaire), transaction });
    await CodeSecours.bulkCreate(
      codes.map((code) => ({ ...cleTitulaire(titulaire), codeHash: this.empreinteSecours(code) })),
      { transaction },
    );
    return codes;
  }

  compterCodesSecours(titulaire: Titulaire): Promise<number> {
    return CodeSecours.count({ where: { ...cleTitulaire(titulaire), dateUtilisation: null } });
  }

  private empreinteSecours(code: string): string {
    return this.coffre.empreinte(USAGE_SECOURS, code.toUpperCase().replace(/[^A-Z0-9]/g, ''));
  }
}
