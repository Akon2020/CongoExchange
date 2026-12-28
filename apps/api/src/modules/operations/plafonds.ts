import type { Transaction } from 'sequelize';
import { NiveauVerification, Pays, type Utilisateur } from '../../db/models';
import { estSuperieur, normaliserDecimal, soustraire } from '../../lib/argent';
import { ErreurMetier } from '../../lib/erreurs';

export const MINUTE_MS = 60_000;
export const JOUR_MS = 24 * 60 * MINUTE_MS;

/** Un plafond « par jour » porte sur les 24 dernières heures : minuit n'est pas le même dans les 17 pays. */
export const ilYAUnJour = () => new Date(Date.now() - JOUR_MS);

/** Pays du client, pour les paramètres propres à un pays. */
export async function lireCodePays({ idPays }: Utilisateur): Promise<string> {
  return (await Pays.findByPk(idPays, { rejectOnEmpty: true })).codeIso2;
}

export const lireNiveau = ({ niveauVerification: niveau }: Utilisateur, transaction: Transaction) =>
  NiveauVerification.findOne({ where: { niveau }, transaction, rejectOnEmpty: true });

export const plafondDepasse = (plafond: string, utilise: string, unite: string) =>
  new ErreurMetier(422, 'PLAFOND_DEPASSE', 'Ce montant dépasse votre plafond sur 24 heures.', {
    details: {
      plafond: normaliserDecimal(plafond),
      reste: estSuperieur(plafond, utilise) ? soustraire(plafond, utilise) : '0',
      unite,
    },
  });
