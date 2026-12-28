import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Bandeau } from '@/components/ui/Bandeau';
import { WifiSlashIcon } from '@/components/ui/icones';
import { useEnLigne } from '@/services/reseau';
import { ErreurChargement } from './Chargement';

interface PropsLecture<T> {
  requete: { data: T | undefined; error: unknown; refetch: () => unknown };
  /** Tient la place du contenu pendant la première lecture. */
  attente: ReactNode;
  children: (donnees: T) => ReactNode;
}

/** Affiche des données lues, ou l'état qui explique leur absence. */
export function Lecture<T>({ requete: { data, error, refetch }, attente, children }: PropsLecture<T>) {
  const { t } = useTranslation();
  const enLigne = useEnLigne();
  if (data !== undefined) return children(data);
  // Sans réseau, la lecture attend la reconnexion : un squelette laisserait croire à un chargement.
  if (!enLigne) return <Bandeau ton="neutre" icone={WifiSlashIcon} texte={t('reseau.sansDonnees')} />;
  if (error) return <ErreurChargement erreur={error} surNouvelEssai={refetch} />;
  return attente;
}
