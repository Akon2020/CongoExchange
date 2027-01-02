import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { LienTexte } from '@/components/ui/LienTexte';
import { SaisieCode } from '@/components/ui/SaisieCode';
import { Texte } from '@/components/ui/Texte';
import { useCompte } from '@/features/compte/useCompte';
import { useParametreNombre } from '@/features/configuration/useParametres';
import { ecrireMontant } from '@/features/echanger/cotation';
import { EcranParcours, GrandMontant } from '@/features/echanger/elements';
import { servicesOperation, useActionOperation } from '@/features/echanger/requetes';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useMaintenant } from '@/hooks/useMaintenant';
import { usePreferences } from '@/services/preferences';
import { useEnLigne } from '@/services/reseau';
import { space } from '@/theme';
import { formaterDuree } from '@/utils/format';
import { abregerAdresse } from '@/utils/montants';
import type { DetailOperation } from './requetes';

/** Code reçu par email, sans lequel l'équipe ne voit pas la demande de retrait. */
export function CodeRetrait({ operation, surConfirmation }: { operation: DetailOperation; surConfirmation: () => void }) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const enLigne = useEnLigne();
  const messageErreur = useMessageErreur();
  const { data: compte } = useCompte();
  const delaiRenvoi = useParametreNombre('codes.delaiRenvoiSecondes');
  const [code, setCode] = useState('');
  const { reference, dateCreation, adresse } = operation;
  const maintenant = useMaintenant(1000);
  const [renvoiPossible, setRenvoiPossible] = useState<number>();
  // Le premier code part avec la demande.
  const ouverture = renvoiPossible ?? new Date(dateCreation).getTime() + (delaiRenvoi ?? 0) * 1000;
  const restant = Math.max(0, Math.ceil((ouverture - maintenant) / 1000));

  const confirmation = useActionOperation(() => servicesOperation.confirmer(reference, code), surConfirmation);
  const annulation = useActionOperation(() => servicesOperation.annuler(reference));
  const renvoi = useMutation({
    mutationFn: () => servicesOperation.renvoyerCode(reference),
    onSuccess: ({ secondesAvantRenvoi }) => {
      setCode('');
      confirmation.reset();
      setRenvoiPossible(Date.now() + secondesAvantRenvoi * 1000);
    },
  });
  const erreur = confirmation.error ?? renvoi.error ?? annulation.error;

  return (
    <EcranParcours
      titre={t('echange.retirer.titreSeul')}
      etape={{ numero: 2, total: 2, nom: t('echange.etapes.confirmation') }}
      pied={
        <>
          <Bouton
            libelle={t('echange.retirer.confirmer')}
            chargement={confirmation.isPending}
            disabled={code.length < 6 || !enLigne || annulation.isPending}
            onPress={() => confirmation.mutate(undefined, { onError: () => setCode('') })}
          />
          <Bouton
            libelle={t('echange.retirer.annuler')}
            variante="contour"
            chargement={annulation.isPending}
            disabled={!enLigne || confirmation.isPending}
            onPress={() => annulation.mutate()}
          />
        </>
      }
    >
      <GrandMontant
        libelle={t('echange.retirer.recevrez', { adresse: abregerAdresse(adresse ?? '') })}
        montant={ecrireMontant(operation.montantRecu, operation.uniteRecue, langue)}
        note={t('echange.retirer.debit', {
          total: ecrireMontant(operation.montantTotal, operation.symbole, langue),
          frais: ecrireMontant(operation.montantFrais, operation.uniteFrais, langue),
        })}
      />
      <View style={{ alignItems: 'center', gap: space[1] }}>
        <Texte variante="h3" accessibilityRole="header">
          {t('echange.retirer.codeTitre')}
        </Texte>
        <Texte variante="bodySmall" couleur="text2" centre>
          {t('echange.retirer.codeTexte', { email: compte?.emailMasque ?? '' })}
        </Texte>
      </View>
      {erreur && <Bandeau ton="erreur" texte={messageErreur(erreur)} />}
      <SaisieCode
        libelle={t('echange.retirer.code')}
        valeur={code}
        surChangement={setCode}
        erreur={Boolean(confirmation.error) && code === ''}
        desactive={confirmation.isPending}
        ouvrirClavier={false}
      />
      <View style={{ alignItems: 'center', paddingVertical: space[1] }}>
        <LienTexte
          libelle={
            restant > 0
              ? t('echange.retirer.renvoyerDans', { temps: formaterDuree(restant) })
              : t('echange.retirer.renvoyer')
          }
          desactive={restant > 0 || renvoi.isPending || !enLigne}
          onPress={() => renvoi.mutate()}
        />
      </View>
    </EcranParcours>
  );
}
