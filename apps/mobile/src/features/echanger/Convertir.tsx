import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { EcranEtat } from '@/components/metier/EcranEtat';
import { useOperationsOuvertes } from '@/components/metier/operations';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Feuille } from '@/components/ui/Feuille';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { ArrowRightIcon, CheckCircleIcon } from '@/components/ui/icones';
import type { DetailOperation } from '@/features/operations/requetes';
import { useMessageErreur } from '@/hooks/useErreurs';
import { usePreferences } from '@/services/preferences';
import { space, useTheme } from '@/theme';
import { estSuperieur, formaterQuantite } from '@/utils/montants';
import { ChoixCrypto } from './ChoixCrypto';
import {
  attendu,
  concerneMontant,
  ecrireMontant,
  ecrirePourcentage,
  lireMontant,
  useErreurMontant,
  useTextesCotation,
} from './cotation';
import { AttenteCryptos, CarteCalcul, CarteMontant, EcranParcours, PaireMontants, Recapitulatif } from './elements';
import { PartsSolde } from './PartsSolde';
import { useCotation, useCreationOperation } from './requetes';
import { useChoixCrypto } from './useChoixCrypto';

export function Convertir() {
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const langue = usePreferences((etat) => etat.langue);
  const ouvertes = useOperationsOuvertes();
  const messageErreur = useMessageErreur();
  const ecrire = useTextesCotation();
  const erreurMontant = useErreurMontant();
  // Convertir revient à vendre une crypto pour en acheter une autre.
  const choix = useChoixCrypto(({ venteActive }) => venteActive);
  const cibles = useChoixCrypto(({ achatActif }) => achatActif);
  const [saisie, setSaisie] = useState('');
  const [apercu, setApercu] = useState(false);
  const [terminee, setTerminee] = useState<DetailOperation>();

  const { crypto, solde } = choix;
  const symbole = crypto?.symbole ?? '';
  const possibles = cibles.options.filter((option) => option.symbole !== symbole);
  const cible = possibles.find((option) => option.symbole === cibles.crypto?.symbole) ?? possibles[0];
  const montant = lireMontant(saisie, langue);
  const depasse = solde !== undefined && montant.valeur !== null && estSuperieur(montant.valeur, solde);
  const cote = useCotation(
    crypto && cible && montant.valeur
      ? { type: 'conversion', symbole, symboleCible: cible.symbole, montant: montant.valeur }
      : null,
  );
  const creation = useCreationOperation((operation) => {
    setApercu(false);
    setTerminee(operation);
  });
  const { cotation } = cote;
  const textes = ecrire(cotation);
  const erreur = erreurMontant(montant, depasse, cote.erreur, creation.error);
  const autreErreur = [cote.erreur, creation.error].find((e) => e && !concerneMontant(e));

  if (terminee) {
    return (
      <ConversionTerminee
        operation={terminee}
        surNouvelle={() => {
          setSaisie('');
          setTerminee(undefined);
        }}
      />
    );
  }
  const titre = t('echange.convertir.titre');
  if (!crypto || !cible) return <AttenteCryptos choix={choix} titre={titre} />;

  const convertir = () => {
    if (!cotation || !montant.valeur) return;
    creation.mutate({
      type: 'conversion',
      corps: { symbole, symboleCible: cible.symbole, montantCrypto: montant.valeur, attendu: attendu(cotation) },
    });
  };
  // Une crypto fermée à l'achat ne peut pas devenir la crypto reçue.
  const inversible =
    choix.options.some((option) => option.symbole === cible.symbole) &&
    cibles.options.some((option) => option.symbole === symbole);
  const inverser = () => {
    choix.choisir(cible.symbole);
    cibles.choisir(symbole);
    setSaisie('');
  };
  const lignes = [
    { libelle: t('echange.frais', { pourcentage: textes.pourcentage }), valeur: textes.frais },
    { libelle: t('echange.cours'), valeur: textes.taux },
    { libelle: t('echange.vousRecevez'), valeur: textes.recu, fort: true },
  ];
  const alerte = autreErreur && <Bandeau ton="erreur" texte={messageErreur(autreErreur)} />;
  const pret = Boolean(cotation) && !depasse && solde !== undefined && ouvertes;

  return (
    <EcranParcours
      titre={titre}
      pied={
        <Bouton libelle={t('echange.convertir.apercu')} disabled={!pret} onPress={() => setApercu(true)} />
      }
    >
      <PaireMontants
        haut={
          <CarteMontant
            libelle={t('echange.convertir.de')}
            saisie={saisie}
            surSaisie={setSaisie}
            enErreur={erreur !== undefined}
            aide={solde && t('echange.disponible', { montant: ecrireMontant(solde, symbole, langue) })}
            unite={
              <ChoixCrypto
                libelle={t('echange.convertir.cryptoDe')}
                options={choix.options}
                crypto={crypto}
                surChoix={choix.choisir}
              />
            }
          />
        }
        bas={
          <CarteCalcul
            libelle={t('echange.convertir.vers')}
            unite={
              <ChoixCrypto
                libelle={t('echange.convertir.cryptoVers')}
                options={possibles}
                crypto={cible}
                surChoix={cibles.choisir}
              />
            }
            valeur={cotation && formaterQuantite(cotation.montantRecu, langue)}
            releve={textes.releve}
          />
        }
        erreur={erreur}
        inverser={{ libelle: t('echange.convertir.inverser'), onPress: inverser, desactive: !inversible }}
      />
      {cotation && <Recapitulatif lignes={lignes} />}
      {solde && <PartsSolde solde={solde} decimales={crypto.decimales} surChoix={setSaisie} />}
      {!apercu && alerte}
      <Feuille
        ouverte={apercu}
        surFermeture={() => setApercu(false)}
        titre={t('echange.convertir.feuille')}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[3] }}>
          <LogoCrypto symbole={symbole} taille={48} />
          <ArrowRightIcon size={20} color={couleurs.text2} weight="bold" />
          <LogoCrypto symbole={cible.symbole} taille={48} />
        </View>
        <Recapitulatif
          lignes={[
            {
              libelle: t('echange.convertir.convertissez'),
              valeur: montant.valeur ? ecrireMontant(montant.valeur, symbole, langue) : undefined,
            },
            ...lignes,
          ]}
        />
        {erreur && <Bandeau ton="erreur" texte={erreur} />}
        {alerte}
        <Bouton
          libelle={t('echange.convertir.maintenant')}
          chargement={creation.isPending}
          disabled={!pret}
          onPress={convertir}
        />
      </Feuille>
    </EcranParcours>
  );
}

function ConversionTerminee({ operation, surNouvelle }: { operation: DetailOperation; surNouvelle: () => void }) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const { symbole, tauxConversion, cible } = operation;
  const recu = ecrireMontant(operation.montantRecu, operation.uniteRecue, langue);
  return (
    <EcranEtat
      icone={CheckCircleIcon}
      ton="succes"
      titre={t('echange.convertir.terminee')}
      texte={t('echange.convertir.termineeTexte', { montant: recu })}
      carte={
        <Recapitulatif
          lignes={[
            {
              libelle: t('echange.convertir.converti'),
              valeur: ecrireMontant(operation.montantCrypto, symbole, langue),
            },
            ...(tauxConversion && cible
              ? [
                  {
                    libelle: t('echange.coursApplique'),
                    valeur: `1 ${symbole} = ${ecrireMontant(tauxConversion, cible.symbole, langue)}`,
                  },
                ]
              : []),
            {
              libelle: t('echange.frais', { pourcentage: ecrirePourcentage(operation.pourcentageFrais, langue) }),
              valeur: ecrireMontant(operation.montantFrais, operation.uniteFrais, langue),
            },
            { libelle: t('echange.reference'), valeur: operation.reference },
          ]}
        />
      }
    >
      <Bouton libelle={t('echange.voirPortefeuille')} onPress={() => router.dismissTo('/portefeuille')} />
      <Bouton libelle={t('echange.convertir.nouvelle')} variante="secondaire" onPress={surNouvelle} />
    </EcranEtat>
  );
}
