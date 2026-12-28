import { useTranslation } from 'react-i18next';
import { Bouton } from '@/components/ui/Bouton';
import { useCopie } from '@/hooks/useCopie';

export function BoutonCopier({ texte }: { texte: string }) {
  const { t } = useTranslation();
  const { copie, copier } = useCopie();
  return (
    <Bouton
      libelle={t(copie ? 'commun.copie' : 'commun.copier')}
      variante="secondaire"
      onPress={() => copier(texte)}
    />
  );
}
