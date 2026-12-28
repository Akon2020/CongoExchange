import { GlobeHemisphereWestIcon } from '@phosphor-icons/react/ssr';
import {
  AO,
  BF,
  BJ,
  CD,
  CG,
  CI,
  CM,
  DZ,
  GA,
  GN,
  MA,
  ML,
  NE,
  NG,
  SN,
  TG,
  TN,
  US,
} from 'country-flag-icons/react/3x2';

// Dessins des drapeaux seulement : la liste des pays vient de l'API, et les États-Unis servent au dollar. Un pays sans dessin garde le globe.
const DRAPEAUX = { AO, BF, BJ, CD, CG, CI, CM, DZ, GA, GN, MA, ML, NE, NG, SN, TG, TN, US };

export function Drapeau({ code }: { code: string }) {
  const Dessin = DRAPEAUX[code.toUpperCase() as keyof typeof DRAPEAUX] as (typeof DRAPEAUX)['CD'] | undefined;
  return Dessin ? (
    <Dessin aria-hidden className="h-4 w-6 shrink-0 rounded-xs" />
  ) : (
    <GlobeHemisphereWestIcon className="size-5 shrink-0 text-text-2" aria-hidden />
  );
}
