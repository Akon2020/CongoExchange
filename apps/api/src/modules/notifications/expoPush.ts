import type { Env } from '../../config/env';
import { z } from '../../lib/zod';
import { RefusDefinitif, type Transporteur } from './messagerie';

const ADRESSE = 'https://exp.host/--/api/v2/push/send';
const DELAI_MS = 10_000;

const reponseExpo = z.object({
  data: z.union([
    z.object({ status: z.literal('ok'), id: z.string() }),
    z.object({ status: z.literal('error'), details: z.object({ error: z.string().optional() }).optional() }),
  ]),
});

/** Notifications des téléphones par Expo Push. Éteintes sans EXPO_PUSH_ACTIF. */
export function creerPushExpo({
  EXPO_PUSH_ACTIF,
  EXPO_PUSH_JETON,
}: Pick<Env, 'EXPO_PUSH_ACTIF' | 'EXPO_PUSH_JETON'>): Transporteur | undefined {
  if (!EXPO_PUSH_ACTIF) return undefined;
  return async ({ destinataire, objet, texte, donnees }) => {
    const reponse = await fetch(ADRESSE, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        ...(EXPO_PUSH_JETON ? { authorization: `Bearer ${EXPO_PUSH_JETON}` } : {}),
      },
      body: JSON.stringify({ to: destinataire, title: objet, body: texte, data: donnees, sound: 'default' }),
      signal: AbortSignal.timeout(DELAI_MS),
    });
    if (!reponse.ok) throw Object.assign(new Error('Envoi refusé par Expo'), { code: `HTTP_${reponse.status}` });
    const { data } = reponseExpo.parse(await reponse.json());
    if (data.status === 'ok') return { idExterne: data.id };
    const motif = data.details?.error ?? 'REFUS_EXPO';
    // Expo demande de ralentir : seul ce refus mérite un nouvel essai.
    if (motif === 'MessageRateExceeded') throw Object.assign(new Error('Débit dépassé'), { code: motif });
    throw new RefusDefinitif(motif);
  };
}
