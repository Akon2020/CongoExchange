import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { ChampMotDePasse } from '@/components/ui/ChampMotDePasse';
import { ChampControle } from '@/features/ChampControle';
import { ChampsNouveauMotDePasse } from '@/features/securite/ChampsNouveauMotDePasse';
import { CLE_SECURITE, CLE_SESSIONS, servicesSecurite } from '@/features/securite/services';
import { useNouveauMotDePasse } from '@/features/securite/useNouveauMotDePasse';
import { useMessageErreur } from '@/hooks/useErreurs';

export default function EcranMotDePasse() {
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  const requetes = useQueryClient();
  const [erreur, setErreur] = useState<string>();
  const { control, handleSubmit, isSubmitting, isValid, longueurMinimale } = useNouveauMotDePasse();

  const envoyer = handleSubmit(async ({ actuel, nouveau }) => {
    setErreur(undefined);
    try {
      await servicesSecurite.changerMotDePasse({ motDePasseActuel: actuel, nouveauMotDePasse: nouveau });
      void requetes.invalidateQueries({ queryKey: CLE_SECURITE });
      void requetes.invalidateQueries({ queryKey: CLE_SESSIONS });
      router.dismissTo({ pathname: '/profil/securite', params: { succes: 'motDePasse' } });
    } catch (e) {
      setErreur(messageErreur(e));
    }
  });

  return (
    <EcranEmpile
      titre={t('securite.changerMotDePasse')}
      pied={
        <Bouton
          libelle={t('commun.enregistrer')}
          chargement={isSubmitting}
          disabled={!isValid}
          onPress={() => void envoyer()}
        />
      }
    >
      {erreur && <Bandeau ton="erreur" texte={erreur} />}
      <ChampControle
        control={control}
        name="actuel"
        composant={ChampMotDePasse}
        libelle={t('motDePasse.actuel')}
        autoComplete="current-password"
        textContentType="password"
      />
      <ChampsNouveauMotDePasse control={control} longueurMinimale={longueurMinimale} />
      <Bandeau texte={t('securite.autresDeconnectes')} />
    </EcranEmpile>
  );
}
