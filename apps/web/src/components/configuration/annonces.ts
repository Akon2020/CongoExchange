import { useTranslations } from 'next-intl';
import type { Modification } from '@/lib/api/services';

export interface Annonce {
  ton: 'succes' | 'information' | 'attention';
  texte: string;
}

/** Dit ce qui s'applique déjà et ce qui attend une autre personne. */
export function useAnnonceDemande() {
  const t = useTranslations('configuration.resultats');
  return (modifications: Modification[]): Annonce => {
    const attente = modifications.filter(({ statut }) => statut === 'enAttente').length;
    const appliquees = modifications.length - attente;
    if (attente === 0) return { ton: 'succes', texte: t('appliquees', { nombre: appliquees }) };
    if (appliquees === 0) return { ton: 'information', texte: t('soumises', { nombre: attente }) };
    return { ton: 'information', texte: t('mixte', { appliquees, attente }) };
  };
}
