import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';

interface PaysTelephone {
  codeIso2: string;
  indicatifTelephonique: string;
}

/** Numéro au format international, ou null s'il n'est pas valide dans ce pays. */
export function normaliserNumero(saisie: string, pays: PaysTelephone): string | null {
  const numero = parsePhoneNumberFromString(saisie, pays.codeIso2.toUpperCase() as CountryCode);
  if (!numero?.isValid() || `+${numero.countryCallingCode}` !== pays.indicatifTelephonique) return null;
  return numero.number;
}
