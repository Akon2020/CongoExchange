import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Dialogue } from '@/components/ui/Dialogue';
import { WarningIcon } from '@/components/ui/icones';
import { servicesOperation, useActionOperation } from '@/features/echanger/requetes';
import { useMessageErreur } from '@/hooks/useErreurs';
import { usePreferences } from '@/services/preferences';
import { formaterHeure } from '@/utils/format';
import type { DetailOperation } from './requetes';

/** Annuler se confirme : un client qui a déjà payé ne doit pas le faire. */
export function Annulation({ operation: { type, reference, dateExpiration } }: { operation: DetailOperation }) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const messageErreur = useMessageErreur();
  const [ouvert, setOuvert] = useState(false);
  const annulation = useActionOperation(() => servicesOperation.annuler(reference));
  const cle = type === 'vente' ? 'vente' : 'achat';
  const expiration =
    dateExpiration &&
    t('echange.annulation.expiration', { heure: formaterHeure(new Date(dateExpiration), langue) });
  return (
    <>
      <Bouton libelle={t(`echange.annulation.${cle}.bouton`)} variante="contour" onPress={() => setOuvert(true)} />
      <Dialogue
        ouvert={ouvert}
        surFermeture={() => setOuvert(false)}
        icone={WarningIcon}
        titre={t(`echange.annulation.${cle}.titre`)}
        texte={[t(`echange.annulation.${cle}.texte`), expiration].filter(Boolean).join(' ')}
      >
        {annulation.error && <Bandeau ton="erreur" texte={messageErreur(annulation.error)} />}
        <Bouton
          libelle={t(`echange.annulation.${cle}.confirmer`)}
          variante="danger"
          chargement={annulation.isPending}
          onPress={() => annulation.mutate()}
        />
        <Bouton libelle={t(`echange.annulation.${cle}.continuer`)} onPress={() => setOuvert(false)} />
      </Dialogue>
    </>
  );
}
