import { CoinsIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Carte } from '@/components/ui/Carte';
import { EtatVide, SqueletteLignes } from '@/components/ui/Etats';
import type { ChoixDeCrypto } from './useChoixCrypto';

/** Ce qui s'affiche tant qu'aucune crypto ne peut être choisie. */
export function AttenteCryptos({ choix }: { choix: ChoixDeCrypto }) {
  const t = useTranslations('client.echange');
  return (
    <Carte>
      {choix.erreur ? (
        <ErreurChargement erreur={choix.erreur} surNouvelEssai={choix.relire} />
      ) : choix.chargee ? (
        <EtatVide icone={CoinsIcon} titre={t('ferme.titre')} texte={t('ferme.texte')} />
      ) : (
        <SqueletteLignes nombre={5} />
      )}
    </Carte>
  );
}
