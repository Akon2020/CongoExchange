import {
  champCodeEmail,
  champCodeTotp,
  champDate,
  champEmail,
  champJeton,
  champLangue,
  champMotDePasse,
  champNom,
} from '../../lib/champs';
import { z } from '../../lib/zod';

export const corpsInscription = z
  .object({
    prenom: champNom(80),
    nom: champNom(80),
    email: champEmail,
    motDePasse: champMotDePasse,
    pays: z
      .string()
      .toLowerCase()
      .regex(/^[a-z]{2}$/)
      .openapi({ example: 'cd', description: 'Code ISO du pays, voir GET /v1/pays.' }),
    telephone: z.string().trim().min(4).max(30).openapi({ example: '812 345 678' }),
    estNumeroWhatsapp: z.boolean().default(false),
    codeParrainage: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{4,16}$/)
      .optional()
      .openapi({ example: 'CE-7Q4K' }),
    langue: champLangue.optional(),
    accepteConditions: z
      .boolean()
      .refine((accepte) => accepte, 'Acceptez les conditions pour continuer')
      .openapi({ description: 'Conditions générales et politique de confidentialité. Doit être vrai.' }),
  })
  .openapi('Inscription');

export const corpsConnexion = z
  .object({ email: champEmail, motDePasse: champMotDePasse })
  .openapi('Connexion');

export const corpsJetonEtape = z.object({ jetonEtape: champJeton });
export const corpsChangementEmail = z.object({ jetonEtape: champJeton, email: champEmail });
export const corpsVerificationEmail = z.object({ jetonEtape: champJeton, code: champCodeEmail });
export const corpsValidation = z
  .object({ jetonEtape: champJeton, code: champCodeTotp })
  .openapi('ValidationConnexion');
export const corpsEmail = z.object({ email: champEmail });
export const corpsCodeReinitialisation = z.object({ email: champEmail, code: champCodeEmail });
export const corpsReinitialisation = z
  .object({ jeton: champJeton, motDePasse: champMotDePasse })
  .openapi('ReinitialisationMotDePasse');

/** Le web n'envoie rien : son jeton est dans un cookie. */
export const corpsRafraichissement = z
  .object({ jetonRafraichissement: champJeton.optional() })
  .default({})
  .openapi('Rafraichissement');

export const schemaJetons = z
  .object({
    jetonAcces: z.string(),
    jetonRafraichissement: z.string(),
    dateExpirationSession: champDate,
  })
  .openapi('Jetons', { description: 'Applications mobiles seulement : à garder dans le stockage sécurisé.' });

export const schemaSessionOuverte = z
  .object({
    etape: z.literal('terminee'),
    dateExpirationAcces: champDate,
    jetons: schemaJetons.optional(),
    identifiantAppareil: z.string().optional().openapi({
      description: "Applications mobiles : à renvoyer dans l'en-tête X-Device-Id à chaque connexion.",
    }),
  })
  .openapi('SessionOuverte');

export const schemaEtapeAttendue = z
  .object({
    etape: z.enum(['verificationEmail', 'codeConnexion', 'totp']),
    jetonEtape: z.string(),
    destination: z.string().optional().openapi({ example: 'r•••••@exemple.com' }),
    secondesAvantRenvoi: z.number().int().optional(),
    dateExpiration: champDate,
  })
  .openapi('EtapeAttendue');

export const schemaConnexion = z
  .discriminatedUnion('etape', [schemaSessionOuverte, schemaEtapeAttendue])
  .openapi('ResultatConnexion');

export const schemaRafraichissement = schemaSessionOuverte
  .pick({ dateExpirationAcces: true, jetons: true })
  .openapi('SessionRafraichie');

export const schemaDemandeReinitialisation = z
  .object({
    destination: z.string().openapi({ example: 'r•••••@exemple.com' }),
    secondesAvantRenvoi: z.number().int(),
    minutesValidite: z.number().int(),
  })
  .openapi('DemandeReinitialisation');

export const schemaJetonReinitialisation = z.object({ jeton: z.string() }).openapi('JetonReinitialisation');
