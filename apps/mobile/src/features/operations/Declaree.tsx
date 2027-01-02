import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { EcranEtat } from '@/components/metier/EcranEtat';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { SuiviEtapes } from '@/components/ui/Etats';
import { ArrowsClockwiseIcon, ShieldCheckIcon } from '@/components/ui/icones';
import { useEtapes } from './suivi';
import type { DetailOperation } from './requetes';
import { useTexteEnCours } from './textes';

/** Confirmation affichée juste après la demande du client : ce qui est fait et ce qui suit. */
export function Declaree({ operation, surSuivi }: { operation: DetailOperation; surSuivi: () => void }) {
  const { t } = useTranslation();
  const etapes = useEtapes(operation);
  const texte = useTexteEnCours(operation);
  const { type, viaPortefeuille } = operation;
  const estRetrait = type === 'retrait';
  const cas = estRetrait
    ? 'retrait'
    : type === 'vente'
      ? viaPortefeuille
        ? 'ventePortefeuille'
        : 'vente'
      : 'achat';
  return (
    <EcranEtat
      icone={estRetrait ? ArrowsClockwiseIcon : ShieldCheckIcon}
      ton="information"
      titre={t(`echange.declaree.${cas}`)}
      texte={texte}
      carte={
        <Carte>
          <SuiviEtapes etapes={etapes} />
        </Carte>
      }
    >
      <Bouton libelle={t(`echange.declaree.${estRetrait ? 'suivreRetrait' : 'suivre'}`)} onPress={surSuivi} />
      <Bouton
        libelle={t('echange.retourAccueil')}
        variante="secondaire"
        onPress={() => router.dismissTo('/')}
      />
    </EcranEtat>
  );
}
