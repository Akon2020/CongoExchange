import { useMutation } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import { EcranEtat } from '@/components/metier/EcranEtat';
import { Bouton } from '@/components/ui/Bouton';
import { FingerprintIcon } from '@/components/ui/icones';
import { useRetourMateriel } from '@/hooks/useRetourMateriel';
import { demanderBiometrie } from '@/services/biometrie';
import { deverrouiller, seDeconnecter } from '@/services/verrouillage';

/** Couvre l'application tant que la personne ne s'est pas identifiée. */
export function EcranVerrou() {
  const { t } = useTranslation();
  // Le bouton retour d'Android ne doit pas agir sur l'écran caché derrière.
  useRetourMateriel(() => undefined);

  const { mutate, isPending, isError, data } = useMutation({
    mutationFn: () => demanderBiometrie(t('verrou.invite'), t('commun.annuler')),
    onSuccess: (resultat) => {
      if (resultat === 'reussi') deverrouiller();
    },
  });
  const probleme = isError ? 'indisponible' : data === 'echec' || data === 'indisponible' ? data : null;

  // La demande s'ouvre seule. Le système la refuse si l'application n'est pas encore au premier plan.
  useEffect(() => {
    if (AppState.currentState === 'active') {
      mutate();
      return;
    }
    const abonnement = AppState.addEventListener('change', (etat) => {
      if (etat !== 'active') return;
      abonnement.remove();
      mutate();
    });
    return () => abonnement.remove();
  }, [mutate]);

  return (
    <EcranEtat
      icone={FingerprintIcon}
      ton="marque"
      titre={t('verrou.titre')}
      texte={t(probleme ? `verrou.${probleme}` : 'verrou.texte')}
    >
      <Bouton
        libelle={t('verrou.deverrouiller')}
        disabled={probleme === 'indisponible'}
        chargement={isPending}
        onPress={() => mutate()}
      />
      <Bouton
        libelle={t('verrou.motDePasse')}
        variante="secondaire"
        // Le mot de passe se vérifie auprès de l'API : c'est une nouvelle connexion.
        onPress={() => void seDeconnecter()}
      />
    </EcranEtat>
  );
}
