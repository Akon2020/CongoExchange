import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bouton } from '@/components/ui/Bouton';

/** Copie un texte et le confirme pendant quelques secondes. */
export function BoutonCopier({ texte }: { texte: string }) {
  const { t } = useTranslation();
  const [copie, setCopie] = useState(false);

  useEffect(() => {
    if (!copie) return;
    const minuterie = setTimeout(() => setCopie(false), 2500);
    return () => clearTimeout(minuterie);
  }, [copie]);

  return (
    <Bouton
      libelle={t(copie ? 'commun.copie' : 'commun.copier')}
      variante="secondaire"
      onPress={() => void Clipboard.setStringAsync(texte).then(setCopie, () => setCopie(false))}
    />
  );
}
