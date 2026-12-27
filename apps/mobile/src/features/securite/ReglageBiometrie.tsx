import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Interrupteur } from '@/components/ui/Controles';
import { demanderBiometrie, lireBiometrie } from '@/services/biometrie';
import { reglerBiometrie, useSession } from '@/services/session';

/** Le réglage ne concerne que ce téléphone. L'activer demande de réussir une première reconnaissance. */
export function ReglageBiometrie() {
  const { t } = useTranslation();
  const active = useSession((etat) => etat.biometrie);
  // Relue au retour dans l'application : la personne a pu enregistrer une empreinte dans les réglages.
  const { data: disponibilite } = useQuery({
    queryKey: ['biometrie'],
    queryFn: lireBiometrie,
    networkMode: 'always',
    staleTime: 0,
  });
  const reglage = useMutation({
    mutationFn: async (valeur: boolean) => {
      if (valeur) {
        const resultat = await demanderBiometrie(t('securite.biometrie.confirmer'), t('commun.annuler'));
        if (resultat !== 'reussi') return;
      }
      await reglerBiometrie(valeur);
    },
  });
  const empechement = disponibilite === 'absente' || disponibilite === 'nonConfiguree' ? disponibilite : null;

  return (
    <Interrupteur
      libelle={t('securite.biometrie.titre')}
      detail={t(`securite.biometrie.${empechement ?? 'detail'}`)}
      valeur={active}
      surChangement={reglage.mutate}
      desactive={reglage.isPending || (!active && disponibilite !== 'prete')}
    />
  );
}
