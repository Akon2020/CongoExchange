import { useTranslation } from 'react-i18next';
import { Bouton } from '@/components/ui/Bouton';
import { Dialogue } from '@/components/ui/Dialogue';
import { LockSimpleIcon } from '@/components/ui/icones';
import { useSession } from '@/services/session';
import { lireDelaiInactivite } from '@/services/verrouillage';

const fermer = () => useSession.setState({ fin: null });

/** Explique pourquoi l'écran de connexion est revenu sans que la personne l'ait demandé. */
export function DialogueFinSession() {
  const { t } = useTranslation();
  const fin = useSession((etat) => etat.fin);
  const minutes = lireDelaiInactivite();
  return (
    <Dialogue
      ouvert={fin !== null}
      surFermeture={fermer}
      icone={LockSimpleIcon}
      titre={t('session.titre')}
      texte={fin === 'inactivite' && minutes ? t('session.inactivite', { minutes }) : t('session.expiree')}
    >
      <Bouton libelle={t('session.seReconnecter')} onPress={fermer} />
    </Dialogue>
  );
}
