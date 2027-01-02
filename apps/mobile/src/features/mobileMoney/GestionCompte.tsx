import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Texte } from '@/components/ui/Texte';
import { useMessageErreur } from '@/hooks/useErreurs';
import { space } from '@/theme';
import { servicesMobileMoney, useActionComptes, type CompteMobileMoney } from './requetes';

interface PropsGestion {
  compte: CompteMobileMoney;
  surFin: () => void;
  surChangement: () => void;
}

/** Ce que le client peut faire d'un numéro enregistré. */
export function GestionCompte({ compte, surFin, surChangement }: PropsGestion) {
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  const [suppression, setSuppression] = useState(false);
  const { idCompteMobileMoney, numeroMasque, estParDefaut } = compte;
  const defaut = useActionComptes(() => servicesMobileMoney.choisirParDefaut(idCompteMobileMoney), surFin);
  const retrait = useActionComptes(() => servicesMobileMoney.retirer(idCompteMobileMoney), surFin);
  const erreur = defaut.error ?? retrait.error;
  return (
    <View style={{ gap: space[2] }}>
      <Texte variante="bodySmall" couleur="text2">
        {suppression ? t('mobileMoney.supprimerTexte') : numeroMasque}
      </Texte>
      {erreur && <Bandeau ton="erreur" texte={messageErreur(erreur)} />}
      {suppression ? (
        <>
          <Bouton
            libelle={t('mobileMoney.supprimer')}
            variante="danger"
            chargement={retrait.isPending}
            onPress={() => retrait.mutate()}
          />
          <Bouton libelle={t('mobileMoney.garder')} variante="contour" onPress={() => setSuppression(false)} />
        </>
      ) : (
        <>
          {!estParDefaut && (
            <Bouton
              libelle={t('mobileMoney.utiliserParDefaut')}
              variante="secondaire"
              chargement={defaut.isPending}
              onPress={() => defaut.mutate()}
            />
          )}
          <Bouton libelle={t('mobileMoney.changer')} variante="secondaire" onPress={surChangement} />
          <Bouton libelle={t('mobileMoney.supprimer')} variante="danger" onPress={() => setSuppression(true)} />
        </>
      )}
    </View>
  );
}
