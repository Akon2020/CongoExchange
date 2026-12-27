import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { EcranEtat } from '@/components/metier/EcranEtat';
import { Bouton } from '@/components/ui/Bouton';
import { CheckCircleIcon } from '@/components/ui/icones';
import { useRetourMateriel } from '@/hooks/useRetourMateriel';
import { useSession } from '@/services/session';

const fermer = () => useSession.setState({ bienvenue: false });

/** Affiché une fois, juste après l'inscription. */
export function EcranBienvenue() {
  const { t } = useTranslation();
  useRetourMateriel(fermer);
  return (
    <EcranEtat
      icone={CheckCircleIcon}
      ton="succes"
      titre={t('authentification.bienvenue.titre')}
      texte={t('authentification.bienvenue.texte')}
    >
      <Bouton
        libelle={t('authentification.bienvenue.verifier')}
        onPress={() => {
          fermer();
          router.push('/profil/identite');
        }}
      />
      <Bouton libelle={t('authentification.bienvenue.plusTard')} variante="secondaire" onPress={fermer} />
    </EcranEtat>
  );
}
