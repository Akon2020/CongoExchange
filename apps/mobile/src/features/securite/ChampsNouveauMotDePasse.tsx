import { useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ChampMotDePasse } from '@/components/ui/ChampMotDePasse';
import { JaugeMotDePasse } from '@/components/ui/JaugeMotDePasse';
import { ChampControle } from '../ChampControle';

export interface SaisieMotDePasse {
  actuel: string;
  nouveau: string;
  confirmation: string;
}

interface PropsChamps {
  control: Control<SaisieMotDePasse>;
  longueurMinimale: number | undefined;
}

export function ChampsNouveauMotDePasse({ control, longueurMinimale }: PropsChamps) {
  const { t } = useTranslation();
  const nouveau = useWatch({ control, name: 'nouveau' });
  return (
    <>
      <ChampControle
        control={control}
        name="nouveau"
        composant={ChampMotDePasse}
        libelle={t('motDePasse.nouveau')}
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <JaugeMotDePasse valeur={nouveau} longueurMinimale={longueurMinimale} />
      <ChampControle
        control={control}
        name="confirmation"
        composant={ChampMotDePasse}
        libelle={t('motDePasse.confirmerNouveau')}
        placeholder={t('motDePasse.confirmerExemple')}
        autoComplete="new-password"
        textContentType="newPassword"
      />
    </>
  );
}
