import { useTranslation } from 'react-i18next';
import { Carte } from '@/components/ui/Carte';
import { EtatVide } from '@/components/ui/Etats';
import { WrenchIcon } from '@/components/ui/icones';

/** Tient la place d'un écran tant que son module n'est pas développé. */
export function EnConstruction() {
  const { t } = useTranslation();
  return (
    <Carte>
      <EtatVide
        icone={WrenchIcon}
        titre={t('commun.enConstruction.titre')}
        texte={t('commun.enConstruction.texte')}
      />
    </Carte>
  );
}
