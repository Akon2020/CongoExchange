import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { EcranEtat } from '@/components/metier/EcranEtat';
import { Bouton } from '@/components/ui/Bouton';
import { LinkSimpleIcon } from '@/components/ui/icones';

export default function LienIntrouvable() {
  const { t } = useTranslation();
  return (
    <EcranEtat
      icone={LinkSimpleIcon}
      titre={t('erreurs.introuvable.titre')}
      texte={t('erreurs.introuvable.texte')}
    >
      <Bouton libelle={t('commun.retourAccueil')} onPress={() => router.replace('/')} />
    </EcranEtat>
  );
}
