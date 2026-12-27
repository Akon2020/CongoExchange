import { z } from 'zod';
import { cle } from '@/hooks/useErreurs';

export const champEmail = z.string().trim().pipe(z.email(cle('email')));
export const champRequis = z.string().min(1, cle('requis'));
const champNom = z
  .string()
  .trim()
  .min(1, cle('requis'))
  .max(80)
  .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'\u2019-]*$/u, cle('nom'));

export const schemaConnexion = z.object({ email: champEmail, motDePasse: champRequis });

export const schemaCompte = z.object({
  prenom: champNom,
  nom: champNom,
  email: champEmail,
  motDePasse: champRequis,
  codeParrainage: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z0-9-]{4,16})?$/, cle('codeParrainage')),
});

export const schemaCoordonnees = z.object({
  pays: champRequis,
  telephone: z
    .string()
    .trim()
    .min(1, cle('requis'))
    .regex(/^[+\d][\d\s().-]{3,29}$/, cle('telephone')),
  estNumeroWhatsapp: z.boolean(),
  accepteConditions: z.boolean().refine((accepte) => accepte, cle('conditions')),
});

/** Code de secours, avec ou sans tiret. */
export const CODE_SECOURS = /^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/;
