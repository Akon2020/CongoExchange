import {
  champCodeTotp,
  champDate,
  champIdentifiant,
  champJeton,
  champLangue,
  champMotDePasse,
} from '../../lib/champs';
import { z } from '../../lib/zod';
import { champDevise } from '../portefeuille/portefeuille.schema';

export const parametresSession = z.object({ idSession: champIdentifiant });

export const corpsMotDePasse = z
  .object({ motDePasseActuel: champMotDePasse, nouveauMotDePasse: champMotDePasse })
  .openapi('ChangementMotDePasse');

export const corpsConfirmation = z
  .object({ motDePasse: champMotDePasse, code: champCodeTotp.optional() })
  .openapi('Confirmation', {
    description: "Le code est exigé si l'application d'authentification est active.",
  });

export const corpsActivationTotp = z
  .object({ jetonActivation: champJeton, code: z.string().regex(/^\d{6}$/, 'Code à 6 chiffres attendu') })
  .openapi('ActivationTotp');

export const corpsReglagesSecurite = z
  .object({ exigeCodeNouvelAppareil: z.boolean(), autoriseMultiAppareils: z.boolean() })
  .partial()
  .refine((valeurs) => Object.keys(valeurs).length > 0, 'Indiquez au moins un réglage')
  .openapi('ReglagesSecurite');

export const corpsPreferences = z
  .object({ langue: champLangue, codeDeviseAffichage: champDevise, theme: z.enum(['systeme', 'clair', 'sombre']) })
  .partial()
  .refine((valeurs) => Object.keys(valeurs).length > 0, 'Indiquez au moins une préférence')
  .openapi('Preferences');

export const schemaEtatSecurite = z
  .object({
    dateModificationMotDePasse: champDate.nullable(),
    dateActivationTotp: champDate.nullable(),
    codesSecoursRestants: z.number().int(),
    codesSecoursTotal: z.number().int(),
  })
  .openapi('EtatSecurite');

export const schemaSecuriteClient = schemaEtatSecurite
  .extend({
    exigeCodeNouvelAppareil: z.boolean(),
    autoriseMultiAppareils: z.boolean(),
    minutesInactivite: z.number().int(),
  })
  .openapi('SecuriteClient');

export const schemaSessions = z
  .object({
    donnees: z.array(
      z.object({
        idSession: champIdentifiant,
        nomAppareil: z.string().openapi({ example: 'Chrome · Windows' }),
        plateforme: z.enum(['web', 'android', 'ios', 'backoffice']),
        ville: z.string().nullable(),
        dateDerniereActivite: champDate,
        estCourante: z.boolean(),
      }),
    ),
  })
  .openapi('Sessions');

export const schemaPreparationTotp = z
  .object({
    secret: z.string().openapi({ description: 'Clé à saisir à la main.' }),
    adresse: z.string().openapi({ description: 'Adresse otpauth:// à afficher en QR code.' }),
    jetonActivation: z.string(),
  })
  .openapi('PreparationTotp');

export const schemaCodesSecours = z
  .object({ codesSecours: z.array(z.string().openapi({ example: '4F7K-2M9Q' })) })
  .openapi('CodesSecours', { description: "Affichés une seule fois. Chaque code ne fonctionne qu'une fois." });

export const schemaCompte = z
  .object({
    prenom: z.string(),
    nom: z.string(),
    email: z.string(),
    emailMasque: z.string(),
    telephone: z.string().nullable(),
    pays: z.object({ codeIso2: z.string(), nom: z.string() }),
    niveauVerification: z.number().int(),
    codeParrainage: z.string(),
    langue: z.string(),
    codeDeviseAffichage: z.string(),
    theme: z.enum(['systeme', 'clair', 'sombre']),
    dateInscription: champDate,
  })
  .openapi('Compte');
