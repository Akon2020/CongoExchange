import * as LocalAuthentication from 'expo-local-authentication';

export type Biometrie = 'prete' | 'nonConfiguree' | 'absente';

/** Seule une biométrie forte au sens du système ouvre l'application. */
export async function lireBiometrie(): Promise<Biometrie> {
  if (!(await LocalAuthentication.hasHardwareAsync())) return 'absente';
  const niveau = await LocalAuthentication.getEnrolledLevelAsync();
  return niveau === LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG ? 'prete' : 'nonConfiguree';
}

export type ResultatBiometrie = 'reussi' | 'annule' | 'echec' | 'indisponible';

const ANNULATIONS = ['user_cancel', 'app_cancel', 'system_cancel', 'user_fallback'];
const INDISPONIBLES = ['not_enrolled', 'not_available', 'passcode_not_set'];

/** Le code du téléphone n'est pas accepté : sans biométrie, il faut le mot de passe du compte. */
export async function demanderBiometrie(invite: string, annuler: string): Promise<ResultatBiometrie> {
  const resultat = await LocalAuthentication.authenticateAsync({
    promptMessage: invite,
    cancelLabel: annuler,
    fallbackLabel: '',
    disableDeviceFallback: true,
    biometricsSecurityLevel: 'strong',
  });
  if (resultat.success) return 'reussi';
  if (ANNULATIONS.includes(resultat.error)) return 'annule';
  return INDISPONIBLES.includes(resultat.error) ? 'indisponible' : 'echec';
}
