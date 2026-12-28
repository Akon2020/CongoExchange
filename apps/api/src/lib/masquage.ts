/** r•••••@exemple.com : la forme affichée par les écrans de code et de connexion. */
export function masquerEmail(email: string): string {
  const [local = '', domaine = ''] = email.split('@');
  return `${local.charAt(0)}•••••@${domaine}`;
}

/** +243 •••• 412 : l'indicatif probable et les trois derniers chiffres. */
export function masquerNumero(numero: string): string {
  return `${numero.slice(0, 4)} •••• ${numero.slice(-3)}`;
}

/** 41.243.•••.12, ou les deux premiers groupes d'une adresse IPv6. */
export function masquerIp(adresse: string): string {
  const parties = adresse.split('.');
  if (parties.length === 4) return `${parties[0]}.${parties[1]}.•••.${parties[3]}`;
  return `${adresse.split(':').slice(0, 2).join(':')}:•••`;
}
