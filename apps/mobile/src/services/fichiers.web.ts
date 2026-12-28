// Le navigateur sert seulement à contrôler l'interface : ses photos restent en mémoire.
export const lireFichier = async (adresse: string): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await (await fetch(adresse)).arrayBuffer());

export const effacerFichier = (adresse: string) => URL.revokeObjectURL(adresse);
