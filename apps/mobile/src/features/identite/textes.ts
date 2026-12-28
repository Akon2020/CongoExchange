import {
  BookOpenIcon,
  IdentificationBadgeIcon,
  IdentificationCardIcon,
  type Icone,
} from '@/components/ui/icones';
import type { components } from '@/services/api/schema';

export type Identite = components['schemas']['Identite'];

/** Photos demandées pour chaque pièce d'identité. L'API refuse une demande incomplète. */
export const PIECES = {
  carteElecteur: { icone: IdentificationCardIcon, faces: ['recto', 'verso', 'selfie'] },
  passeport: { icone: BookOpenIcon, faces: ['recto', 'selfie'] },
  permisConduire: { icone: IdentificationBadgeIcon, faces: ['recto', 'verso', 'selfie'] },
} as const satisfies Record<string, { icone: Icone; faces: readonly string[] }>;

export type Piece = keyof typeof PIECES;
export type Face = (typeof PIECES)[Piece]['faces'][number];
export const LISTE_PIECES = Object.keys(PIECES) as Piece[];
