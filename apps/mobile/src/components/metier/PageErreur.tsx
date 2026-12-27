import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Bouton } from '@/components/ui/Bouton';
import { WarningOctagonIcon } from '@/components/ui/icones';
import { EcranEtat } from './EcranEtat';

/** Remplace l'écran quand son affichage échoue. */
export function PageErreur({ retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();

  // L'erreur peut survenir avant la fin du démarrage : sans cela, elle resterait cachée.
  useEffect(() => SplashScreen.hide(), []);

  return (
    <EcranEtat
      icone={WarningOctagonIcon}
      ton="danger"
      titre={t('erreurs.inattendue.titre')}
      texte={t('erreurs.inattendue.texte')}
    >
      <Bouton libelle={t('commun.reessayer')} onPress={() => void retry()} />
    </EcranEtat>
  );
}
