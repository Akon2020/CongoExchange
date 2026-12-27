'use client';

import { useTranslations } from 'next-intl';
import { Carte } from '@/components/ui/Carte';
import { useParametres } from '@/hooks/useConfiguration';
import { LigneReglage } from './ChampReglage';
import { AttenteDonnees, EcranReglages } from './EcranReglages';
import { reglageParametre } from './reglages';

/** Mise à jour de l'application mobile. Les mesures de l'écran viendront avec la supervision. */
export function VersionsApplications() {
  const t = useTranslations('configuration');
  const parametres = useParametres();
  if (!parametres.data) return <AttenteDonnees lectures={[parametres]} />;
  return (
    <EcranReglages>
      <Carte className="bureau:max-w-3xl">
        <h2 className="mb-2.5 text-h3">{t('versions')}</h2>
        {parametres.data
          .filter(({ section }) => section === 'versions')
          .map((parametre) => (
            <LigneReglage key={parametre.cle} reglage={reglageParametre(parametre)} />
          ))}
      </Carte>
    </EcranReglages>
  );
}
