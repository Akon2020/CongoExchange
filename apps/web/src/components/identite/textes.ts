import type { Icon } from '@phosphor-icons/react';
import {
  BookOpenIcon,
  CarIcon,
  CheckCircleIcon,
  FileTextIcon,
  IdentificationCardIcon,
  SealWarningIcon,
  ShieldCheckIcon,
  WarningCircleIcon,
  XCircleIcon,
} from '@phosphor-icons/react/ssr';
import type { TonEtiquette } from '@/components/ui/Etiquette';
import type { EtatIdentite, FaceDocument, TypeDocument } from '@/lib/api/services';

/** Icône et ton de l'état d'une identité, les mêmes pour le client et pour l'équipe. */
export const ETATS_IDENTITE: Record<EtatIdentite, { icone: Icon; ton: TonEtiquette }> = {
  nonVerifiee: { icone: SealWarningIcon, ton: 'neutral' },
  enAttente: { icone: ShieldCheckIcon, ton: 'info' },
  verifiee: { icone: CheckCircleIcon, ton: 'success' },
  refusee: { icone: XCircleIcon, ton: 'danger' },
  documentDemande: { icone: WarningCircleIcon, ton: 'warning' },
};

export const ICONES_DOCUMENT: Record<TypeDocument, Icon> = {
  carteElecteur: IdentificationCardIcon,
  passeport: BookOpenIcon,
  permisConduire: CarIcon,
  justificatifDomicile: FileTextIcon,
};

/** Photos demandées pour chaque pièce d'identité. L'API refuse une demande incomplète. */
export const PIECES = {
  carteElecteur: ['recto', 'verso', 'selfie'],
  passeport: ['recto', 'selfie'],
  permisConduire: ['recto', 'verso', 'selfie'],
} as const satisfies Partial<Record<TypeDocument, readonly FaceDocument[]>>;
export type Piece = keyof typeof PIECES;
export type FacePiece = (typeof PIECES)[Piece][number];
