import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';

/** Copie un texte et le confirme pendant quelques secondes. */
export function useCopie() {
  const [copie, setCopie] = useState(false);
  useEffect(() => {
    if (!copie) return;
    const minuterie = setTimeout(() => setCopie(false), 2500);
    return () => clearTimeout(minuterie);
  }, [copie]);
  const copier = (texte: string) => void Clipboard.setStringAsync(texte).then(setCopie, () => setCopie(false));
  return { copie, copier };
}
