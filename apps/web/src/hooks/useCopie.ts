import { useEffect, useState } from 'react';

/** Copie un texte et le signale pendant deux secondes. */
export function useCopie() {
  const [copie, setCopie] = useState(false);
  useEffect(() => {
    if (!copie) return undefined;
    const minuterie = setTimeout(() => setCopie(false), 2000);
    return () => clearTimeout(minuterie);
  }, [copie]);

  const copier = async (texte: string) => {
    await navigator.clipboard.writeText(texte);
    setCopie(true);
  };
  return { copie, copier };
}
