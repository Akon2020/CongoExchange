import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { servicesOperation, useActionOperation } from '@/features/echanger/requetes';
import { choisirPhoto } from '@/features/identite/photos';
import { useMessageErreur } from '@/hooks/useErreurs';
import { ErreurApi } from '@/services/api/erreurs';
import { space } from '@/theme';
import type { DetailOperation } from './requetes';

/** Capture du paiement, envoyée dès qu'elle est choisie. Elle reste facultative. */
export function Preuve({ operation: { reference, paiement } }: { operation: DetailOperation }) {
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  const [illisible, setIllisible] = useState(false);
  const envoi = useActionOperation((photo: string) => servicesOperation.joindrePreuve(reference, photo));
  const jointe = paiement?.preuveEnvoyee;

  const choisir = async () => {
    setIllisible(false);
    envoi.reset();
    const photo = await choisirPhoto().catch(() => {
      setIllisible(true);
      return null;
    });
    if (photo) envoi.mutate(photo);
  };
  // Une image que le téléphone ne sait pas lire échoue avant tout appel à l'API.
  const erreur =
    illisible || (envoi.error && !(envoi.error instanceof ErreurApi))
      ? t('echange.paiement.captureEchec')
      : envoi.error && messageErreur(envoi.error);
  return (
    <View style={{ gap: space[2] }}>
      {jointe && <Bandeau ton="succes" texte={t('echange.paiement.captureJointe')} />}
      {erreur && <Bandeau ton="erreur" texte={erreur} />}
      <Bouton
        libelle={t(jointe ? 'echange.paiement.captureRemplacer' : 'echange.paiement.capture')}
        variante="secondaire"
        chargement={envoi.isPending}
        onPress={() => void choisir()}
      />
    </View>
  );
}
