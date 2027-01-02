import { CATEGORIES_NOTIFICATION } from '../../db/models';
import { champDate, champIdentifiant } from '../../lib/champs';
import { z } from '../../lib/zod';

const categorie = z.enum(CATEGORIES_NOTIFICATION);

export const requeteNotifications = z.object({
  categorie: categorie.optional(),
  nonLues: z.stringbool().optional().openapi({ type: 'boolean' }),
  curseur: champIdentifiant.optional(),
  limite: z.coerce.number().int().min(1).max(100).default(20),
});
export type FiltresNotifications = z.output<typeof requeteNotifications>;

const nonLues = z.number().int().openapi({ description: 'Nombre total de notifications non lues.' });

export const schemaNotifications = z
  .object({
    donnees: z.array(
      z.object({
        idNotification: champIdentifiant,
        code: z.string().openapi({ description: "Événement annoncé, pour choisir l'icône.", example: 'achatTermine' }),
        categorie,
        titre: z.string(),
        contenu: z.string(),
        reference: z.string().nullable().openapi({ description: 'Opération à ouvrir.', example: 'CE-48213' }),
        ticket: z.string().nullable().openapi({ description: "Demande d'assistance à ouvrir.", example: 'T-1042' }),
        estLue: z.boolean(),
        dateCreation: champDate,
      }),
    ),
    nonLues,
    curseurSuivant: champIdentifiant.nullable(),
  })
  .openapi('ListeNotifications');

export const schemaNonLues = z.object({ nonLues }).openapi('NotificationsNonLues');

export const corpsLecture = z
  .object({ idNotifications: z.array(champIdentifiant).min(1).max(100).optional() })
  .openapi('LectureNotifications', {
    description: 'Sans identifiant, toutes les notifications sont marquées comme lues.',
  });

const canaux = { parApplication: z.boolean(), parEmail: z.boolean(), parSms: z.boolean() };

export const corpsPreference = z
  .object({ categorie })
  .extend(z.object(canaux).partial().shape)
  .refine((valeurs) => Object.keys(valeurs).length > 1, 'Indiquez au moins un canal')
  .openapi('ModificationPreferenceNotification');
export type ModificationPreference = z.output<typeof corpsPreference>;

export const schemaPreferences = z
  .object({
    canaux: z
      .object({ application: z.boolean(), email: z.boolean(), sms: z.boolean() })
      .openapi({ description: 'Canaux disponibles.' }),
    donnees: z.array(
      z.object({
        categorie,
        ...canaux,
        obligatoires: z
          .array(z.enum(['parApplication', 'parEmail', 'parSms']))
          .openapi({ description: 'Canaux qui ne peuvent pas être coupés.' }),
      }),
    ),
  })
  .openapi('PreferencesNotifications');

export const corpsTelephone = z
  .object({ jeton: z.string().regex(/^Expo(nent)?PushToken\[[\w-]{10,200}\]$/, 'Jeton Expo Push attendu') })
  .openapi('TelephoneNotifie');

const canal = z.enum(['email', 'push']);
export const parametresFile = z.object({ canal });

export const schemaFiles = z
  .object({
    donnees: z.array(
      z.object({
        canal,
        enAttente: z.number().int(),
        echecs: z.number().int().openapi({ description: 'Nouvel essai prévu.' }),
        abandonnes: z.number().int().openapi({ description: "Messages que l'équipe peut encore relancer." }),
      }),
    ),
  })
  .openapi('FilesMessages');

export const schemaRelance = z
  .object({ nombre: z.number().int().openapi({ description: 'Messages remis en file.' }) })
  .openapi('RelanceMessages');
