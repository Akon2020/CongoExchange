import {
  champCodeTotp,
  champDate,
  champEmail,
  champIdentifiant,
  champJeton,
  champLangue,
  champMotDePasse,
  champNom,
} from '../../lib/champs';
import { z } from '../../lib/zod';
import { schemaPreparationTotp } from '../compte/compte.schema';
import { CODES_PREFERENCES } from './membres.service';

export const corpsJetonInvitation = z.object({ jeton: champJeton });
export const corpsAcceptation = z
  .object({ jeton: champJeton, motDePasse: champMotDePasse })
  .openapi('AcceptationInvitation');
export const corpsValidationTotp = z.object({ jetonEtape: champJeton, code: champCodeTotp });
export const corpsActivationEquipe = z
  .object({
    jetonEtape: champJeton,
    jetonActivation: champJeton,
    code: z.string().regex(/^\d{6}$/, 'Code à 6 chiffres attendu'),
  })
  .openapi('ActivationTotpEquipe');

export const schemaConnexionEquipe = z
  .discriminatedUnion('etape', [
    z.object({ etape: z.literal('totp'), jetonEtape: z.string(), dateExpiration: champDate }),
    z.object({
      etape: z.literal('activationTotp'),
      jetonEtape: z.string(),
      dateExpiration: champDate,
      preparation: schemaPreparationTotp,
    }),
    z.object({
      etape: z.literal('terminee'),
      dateExpirationAcces: champDate,
      codesSecours: z.array(z.string()).optional(),
    }),
  ])
  .openapi('ResultatConnexionEquipe');

export const schemaInvitationRecue = z
  .object({ email: z.string(), nomComplet: z.string(), nomRole: z.string(), nomInvitant: z.string() })
  .openapi('InvitationRecue');

const champCodeRole = z.string().min(1).max(40).openapi({ example: 'agentValidation' });
const champMotif = z.string().trim().min(3).max(255);
const niveau = z.enum(['complet', 'lecture']);

export const corpsInvitation = z
  .object({ nomComplet: champNom(160), email: champEmail, codeRole: champCodeRole })
  .openapi('Invitation');
export const parametresInvitation = z.object({ idInvitation: champIdentifiant });
export const parametresMembre = z.object({ idMembre: champIdentifiant });
export const corpsRole = z.object({ codeRole: champCodeRole, motif: champMotif.optional() });
export const corpsMotif = z.object({ motif: champMotif });

export const schemaInvitationEnvoyee = z
  .object({ idInvitation: champIdentifiant, emailEnvoye: z.boolean() })
  .openapi('InvitationEnvoyee');
export const schemaInvitations = z
  .object({
    donnees: z.array(
      z.object({
        idInvitation: champIdentifiant,
        email: z.string(),
        nomComplet: z.string(),
        codeRole: z.string(),
        nomRole: z.string(),
        estExpiree: z.boolean(),
        dateExpiration: champDate,
        dateCreation: champDate,
      }),
    ),
  })
  .openapi('Invitations');

export const schemaMembres = z
  .object({
    donnees: z.array(
      z.object({
        idMembre: champIdentifiant,
        nomComplet: z.string(),
        emailMasque: z.string(),
        codeRole: z.string(),
        nomRole: z.string(),
        statut: z.enum(['invite', 'actif', 'suspendu', 'desactive']),
        doubleAuthentificationActive: z.boolean(),
        dateDerniereActivite: champDate.nullable(),
      }),
    ),
  })
  .openapi('Membres');

export const schemaRoles = z
  .object({
    permissions: z.array(z.object({ code: z.string(), module: z.string(), libelle: z.string() })),
    roles: z.array(
      z.object({
        code: z.string(),
        nom: z.string(),
        description: z.string(),
        permissions: z.record(z.string(), niveau),
      }),
    ),
  })
  .openapi('Roles');

export const corpsProfil = z
  .object({
    nomComplet: champNom(160),
    telephone: z
      .string()
      .regex(/^\+[1-9]\d{6,14}$/, 'Format international attendu (+243970000000)')
      .nullable(),
    langue: champLangue,
    theme: z.enum(['systeme', 'clair', 'sombre']),
  })
  .partial()
  .refine((valeurs) => Object.keys(valeurs).length > 0, 'Indiquez au moins une valeur')
  .openapi('ModificationProfilMembre');

export const schemaProfil = z
  .object({
    idMembre: champIdentifiant,
    nomComplet: z.string(),
    email: z.string(),
    telephone: z.string().nullable(),
    langue: z.string(),
    theme: z.enum(['systeme', 'clair', 'sombre']),
    dateCreation: champDate,
    role: z.object({ code: z.string(), nom: z.string() }),
    permissions: z.record(z.string(), niveau),
    minutesInactivite: z.number().int().openapi({ description: 'Délai avant la déconnexion automatique.' }),
  })
  .openapi('ProfilMembre');

const preference = z.object({
  code: z.enum(CODES_PREFERENCES),
  parApplication: z.boolean(),
  parEmail: z.boolean(),
  parWhatsapp: z.boolean(),
});
export const corpsPreferences = z.object({ donnees: z.array(preference).min(1).max(CODES_PREFERENCES.length) });
export const schemaPreferences = z.object({ donnees: z.array(preference) }).openapi('PreferencesMembre');
