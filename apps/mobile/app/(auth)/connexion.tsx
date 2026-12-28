import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { EcranEmpile } from '@/components/metier/Ecran';
import { BandeauMaintenance } from '@/components/metier/BandeauMaintenance';
import { PuceLangue } from '@/components/metier/PuceLangue';
import { TitrePage } from '@/components/metier/TitrePage';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { ChampMotDePasse } from '@/components/ui/ChampMotDePasse';
import { CaseACocher } from '@/components/ui/Controles';
import { LienTexte } from '@/components/ui/LienTexte';
import { Symbole } from '@/components/ui/Symbole';
import { Texte } from '@/components/ui/Texte';
import { EnvelopeSimpleIcon } from '@/components/ui/icones';
import { ChampControle } from '@/features/ChampControle';
import { EcranBlocage } from '@/features/auth/EcranBlocage';
import { EtapeCodeEmail } from '@/features/auth/EtapeCodeEmail';
import { EtapeTotp } from '@/features/auth/EtapeTotp';
import { schemaConnexion } from '@/features/auth/schemas';
import type { EtapeAttendue, SessionOuverte } from '@/features/auth/types';
import { minutesDeblocage, useMessageErreur } from '@/hooks/useErreurs';
import { useRetourMateriel } from '@/hooks/useRetourMateriel';
import { api, lire } from '@/services/api/client';
import { ErreurApi } from '@/services/api/erreurs';
import { coffre } from '@/services/coffre';
import { ouvrirSession } from '@/services/session';
import { space } from '@/theme';

type Resultat = EtapeAttendue | SessionOuverte;

export default function EcranConnexion() {
  const [etape, setEtape] = useState<EtapeAttendue | null>(null);
  const [blocage, setBlocage] = useState<{ minutes: number; fin: Date } | null>(null);
  const abandonner = () => setEtape(null);
  useRetourMateriel(etape ? abandonner : undefined);

  const suivre = async (resultat: Resultat) => {
    if (resultat.etape === 'terminee') await ouvrirSession(resultat);
    else setEtape(resultat);
  };
  const valider = async (jetonEtape: string, code: string) => {
    const body = { jetonEtape, code };
    await suivre(
      await lire(
        etape?.etape === 'verificationEmail'
          ? api.POST('/v1/auth/inscription/verification', { body })
          : api.POST('/v1/auth/connexion/validation', { body }),
      ),
    );
  };

  // Le délai dépassé, l'écran laisse la place au formulaire.
  useEffect(() => {
    if (!blocage) return;
    const minuterie = setTimeout(() => setBlocage(null), blocage.fin.getTime() - Date.now());
    return () => clearTimeout(minuterie);
  }, [blocage]);

  if (blocage) return <EcranBlocage {...blocage} />;
  if (etape) {
    return (
      <EcranEmpile surRetour={abandonner} fin={<PuceLangue />}>
        {etape.etape === 'totp' ? (
          <EtapeTotp surCode={(code) => valider(etape.jetonEtape, code)} />
        ) : (
          <EtapeCodeEmail
            etape={etape}
            surNouvelleEtape={setEtape}
            surCode={(code) => valider(etape.jetonEtape, code)}
          />
        )}
      </EcranEmpile>
    );
  }
  return (
    <FormulaireConnexion
      surResultat={suivre}
      surBlocage={(erreur) => {
        const minutes = minutesDeblocage(erreur);
        setBlocage({ minutes, fin: new Date(Date.now() + minutes * 60_000) });
      }}
    />
  );
}

interface PropsFormulaire {
  surResultat: (resultat: Resultat) => Promise<void>;
  surBlocage: (erreur: ErreurApi) => void;
}

function FormulaireConnexion({ surResultat, surBlocage }: PropsFormulaire) {
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  const [seSouvenir, setSeSouvenir] = useState(true);
  const [erreur, setErreur] = useState<{ message: string; identifiants: boolean }>();
  const {
    control,
    handleSubmit,
    getValues,
    setValue,
    setFocus,
    formState: { isSubmitting },
  } = useForm({ resolver: zodResolver(schemaConnexion), defaultValues: { email: '', motDePasse: '' } });

  // L'adresse gardée à la dernière connexion, sauf si la personne a déjà commencé à écrire.
  useEffect(() => {
    let actif = true;
    coffre
      .lire('email')
      .then((email) => {
        if (actif && email && !getValues('email')) setValue('email', email);
      })
      .catch(() => undefined);
    return () => {
      actif = false;
    };
  }, [getValues, setValue]);

  const envoyer = handleSubmit(async (body) => {
    setErreur(undefined);
    try {
      const resultat = await lire(api.POST('/v1/auth/connexion', { body }));
      // Un oubli de l'adresse ne doit pas empêcher la connexion.
      await (seSouvenir ? coffre.ecrire('email', body.email) : coffre.effacer('email')).catch(() => undefined);
      await surResultat(resultat);
    } catch (e) {
      if (e instanceof ErreurApi && e.code === 'COMPTE_BLOQUE') surBlocage(e);
      else {
        setErreur({
          message: messageErreur(e),
          identifiants: e instanceof ErreurApi && e.code === 'IDENTIFIANTS_INVALIDES',
        });
      }
    }
  });
  const refuse = erreur?.identifiants ? true : undefined;

  return (
    <EcranEmpile
      surRetour={null}
      fin={<PuceLangue />}
      pied={
        <>
          <Bouton
            libelle={t('authentification.seConnecter')}
            chargement={isSubmitting}
            onPress={() => void envoyer()}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space[0] }}>
            <Texte variante="bodySmall" couleur="text2">
              {t('authentification.connexion.pasDeCompte')}
            </Texte>
            <LienTexte
              libelle={t('authentification.creerCompte')}
              couleur="text"
              onPress={() => router.push('/inscription')}
            />
          </View>
        </>
      }
    >
      <BandeauMaintenance />
      <Symbole taille={52} />
      <TitrePage titre={t('authentification.connexion.titre')} texte={t('authentification.connexion.texte')} />
      {erreur && <Bandeau ton="erreur" texte={erreur.message} />}
      <ChampControle
        control={control}
        name="email"
        libelle={t('authentification.email')}
        icone={EnvelopeSimpleIcon}
        placeholder={t('authentification.emailExemple')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => setFocus('motDePasse')}
        erreur={refuse}
      />
      <ChampControle
        control={control}
        name="motDePasse"
        composant={ChampMotDePasse}
        libelle={t('motDePasse.libelle')}
        placeholder={t('motDePasse.exemple')}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={() => void envoyer()}
        erreur={refuse}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexGrow: 1, flexShrink: 1 }}>
          <CaseACocher
            libelle={t('authentification.connexion.seSouvenir')}
            valeur={seSouvenir}
            surChangement={setSeSouvenir}
          />
        </View>
        <LienTexte
          libelle={t('authentification.connexion.motDePasseOublie')}
          onPress={() => router.push('/mot-de-passe-oublie')}
        />
      </View>
    </EcranEmpile>
  );
}
