'use client';

import { CloudSlashIcon } from '@phosphor-icons/react/ssr';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { Bouton } from '@/components/ui/Bouton';
import { BoutonCopier } from '@/components/ui/BoutonCopier';
import { Pastille } from '@/components/ui/Pastille';
import { useMessageErreur } from '@/hooks/useErreurs';
import { ErreurApi } from '@/lib/api/erreurs';

interface Props {
  erreur: unknown;
  surNouvelEssai: () => unknown;
}

/** Une lecture a échoué : la cause en clair, la référence pour l'équipe technique, un nouvel essai. */
export function ErreurChargement({ erreur, surNouvelEssai }: Props) {
  const t = useTranslations('commun');
  const messageErreur = useMessageErreur();
  const format = useFormatter();
  const heure = format.dateTime(useNow(), { timeStyle: 'short' });
  const reference = erreur instanceof ErreurApi ? erreur.idRequete : null;
  const estReseau = erreur instanceof ErreurApi && erreur.estPassagere;

  return (
    <div role="alert" className="flex flex-col items-center px-4 py-10 text-center">
      <Pastille icone={CloudSlashIcon} ton="erreur" />
      <h2 className="mt-4 text-h3">{t('erreurChargement.titre')}</h2>
      <p className="mt-2 max-w-md text-body-small text-text-2">
        {estReseau ? t('erreurChargement.reseau') : messageErreur(erreur)}
      </p>
      {reference && (
        <p className="mt-3 text-caption text-text-3">{t('erreurChargement.reference', { reference, heure })}</p>
      )}
      <div className="mt-5 flex flex-wrap justify-center gap-2.5">
        <Bouton taille="compact" onClick={() => void surNouvelEssai()}>
          {t('reessayer')}
        </Bouton>
        {reference && <BoutonCopier texte={reference} libelle={t('erreurChargement.copierReference')} />}
      </div>
    </div>
  );
}
