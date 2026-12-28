import { ErreurMetier } from './erreurs';

export const TYPES_IMAGE = ['image/jpeg', 'image/png'] as const;
export type TypeImage = (typeof TYPES_IMAGE)[number];

const SIGNATURES: [TypeImage, Buffer][] = [
  ['image/jpeg', Buffer.from([0xff, 0xd8, 0xff])],
  ['image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
];

/** Reconnaît le type d'après le contenu : le type annoncé par l'expéditeur ne prouve rien. */
export function reconnaitreImage(contenu: Buffer): TypeImage | null {
  const trouvee = SIGNATURES.find(([, signature]) => contenu.subarray(0, signature.length).equals(signature));
  return trouvee?.[0] ?? null;
}

/** Refuse un corps de requête qui n'est pas une image JPEG ou PNG. */
export function exigerImage(contenu: unknown): { contenu: Buffer; typeMime: TypeImage } {
  const typeMime = Buffer.isBuffer(contenu) ? reconnaitreImage(contenu) : null;
  if (!Buffer.isBuffer(contenu) || !typeMime) {
    throw new ErreurMetier(422, 'FORMAT_IMAGE_REFUSE', 'Envoyez une photo au format JPG ou PNG.');
  }
  return { contenu, typeMime };
}
