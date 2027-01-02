import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { revenir } from '@/components/metier/Ecran';
import { EcranEtat } from '@/components/metier/EcranEtat';
import { useOperationsOuvertes } from '@/components/metier/operations';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Texte } from '@/components/ui/Texte';
import { CameraIcon, IdentificationCardIcon, TimerIcon } from '@/components/ui/icones';
import { useCompte } from '@/features/compte/useCompte';
import { useParametreNombre, useParametresPublics, useParametreTexte } from '@/features/configuration/useParametres';
import { useMessageErreur } from '@/hooks/useErreurs';
import { usePreferences } from '@/services/preferences';
import { space, useTheme } from '@/theme';
import { ressembleAdresse } from '@/utils/adresses';
import { estSuperieur } from '@/utils/montants';
import { ChampAdresse, ChoixReseau } from './AdresseCrypto';
import { ChoixCrypto } from './ChoixCrypto';
import {
  attendu,
  champRefuse,
  concerneMontant,
  ecrireMontant,
  lireMontant,
  useErreurMontant,
  useTextesCotation,
} from './cotation';
import { AttenteCryptos, CarteMontant, EcranParcours, Recapitulatif, suivreNouvelle } from './elements';
import { PartsSolde } from './PartsSolde';
import { useCotation, useCreationOperation } from './requetes';
import { reseauxOuverts, useChoixCrypto } from './useChoixCrypto';

export function Retirer() {
  const { t } = useTranslation();
  const { data: parametres } = useParametresPublics();
  const { data: compte } = useCompte();
  if (parametres?.['retraits.identiteObligatoire'] === true && compte?.niveauVerification === 0) {
    return <IdentiteRequise />;
  }
  return <Formulaire titre={t('echange.retirer.titreSeul')} avecCode={parametres?.['retraits.codeConfirmation'] === true} />;
}

function IdentiteRequise() {
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const heures = useParametreNombre('kyc.delaiCibleHeures');
  const besoins = [
    { icone: IdentificationCardIcon, texte: t('echange.retirer.piece') },
    { icone: CameraIcon, texte: t('echange.retirer.selfie') },
    ...(heures ? [{ icone: TimerIcon, texte: t('echange.retirer.reponse', { heures }) }] : []),
  ];
  return (
    <EcranEtat
      icone={IdentificationCardIcon}
      ton="marque"
      titre={t('echange.retirer.identite.titre')}
      texte={t('echange.retirer.identite.texte')}
      carte={
        <Carte style={{ gap: space[3] }}>
          {besoins.map(({ icone: IconeBesoin, texte }) => (
            <View key={texte} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
              <IconeBesoin size={20} color={couleurs.primaryText} />
              <Texte variante="bodySmall" style={{ flex: 1 }}>
                {texte}
              </Texte>
            </View>
          ))}
        </Carte>
      }
    >
      <Bouton
        libelle={t('echange.retirer.identite.verifier')}
        onPress={() => router.replace('/profil/identite')}
      />
      <Bouton libelle={t('echange.retirer.identite.plusTard')} variante="secondaire" onPress={revenir} />
    </EcranEtat>
  );
}

/** Unité du minimum des frais de retrait, fixée par son paramètre. */
const UNITE_MINIMUM = 'USDT';

function Formulaire({ titre, avecCode }: { titre: string; avecCode: boolean }) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const ouvertes = useOperationsOuvertes();
  const messageErreur = useMessageErreur();
  const ecrire = useTextesCotation();
  const erreurMontant = useErreurMontant();
  const minimum = useParametreTexte('frais.retrait.minimum');
  const delai = useParametreTexte('retraits.delaiAnnonce');
  const choix = useChoixCrypto((crypto) => crypto.retraitActif && reseauxOuverts(crypto).length > 0);
  const [codeReseau, setCodeReseau] = useState('');
  const [adresse, setAdresse] = useState('');
  const [saisie, setSaisie] = useState('');

  const { crypto, solde } = choix;
  const symbole = crypto?.symbole ?? '';
  const reseaux = reseauxOuverts(crypto);
  const reseau = reseaux.find(({ code }) => code === codeReseau) ?? reseaux[0];
  const montant = lireMontant(saisie, langue);
  const depasse = solde !== undefined && montant.valeur !== null && estSuperieur(montant.valeur, solde);
  const cote = useCotation(
    reseau && montant.valeur ? { type: 'retrait', symbole, montant: montant.valeur, reseau: reseau.code } : null,
  );
  // La demande créée attend son code : son écran de suivi le demande.
  const creation = useCreationOperation(suivreNouvelle);
  const { cotation } = cote;
  const textes = ecrire(cotation);
  const erreur = erreurMontant(montant, depasse, cote.erreur, creation.error);
  const estAdresseRefusee = champRefuse(creation.error, 'adresse');
  const autreErreur = [cote.erreur, creation.error].find(
    (e) => e && !concerneMontant(e) && !champRefuse(e, 'adresse'),
  );
  if (!crypto || !reseau) return <AttenteCryptos choix={choix} titre={titre} />;

  const retirer = () => {
    if (!cotation || !montant.valeur) return;
    creation.mutate({
      type: 'retrait',
      corps: {
        symbole,
        montantCrypto: montant.valeur,
        reseau: reseau.code,
        adresse,
        attendu: attendu(cotation),
      },
    });
  };
  const { pourcentage } = textes;

  return (
    <EcranParcours
      titre={titre}
      etape={avecCode ? { numero: 1, total: 2, nom: t('echange.etapes.montant') } : undefined}
      pied={
        <Bouton
          libelle={t(avecCode ? 'commun.continuer' : 'echange.retirer.confirmer')}
          chargement={creation.isPending || creation.isSuccess}
          disabled={
            !cotation || depasse || solde === undefined || !ouvertes || !ressembleAdresse(reseau.code, adresse)
          }
          onPress={retirer}
        />
      }
    >
      <CarteMontant
        libelle={t('echange.retirer.aRetirer')}
        saisie={saisie}
        surSaisie={setSaisie}
        enErreur={erreur !== undefined}
        aide={solde && t('echange.disponible', { montant: ecrireMontant(solde, symbole, langue) })}
        unite={
          <ChoixCrypto
            libelle={t('echange.crypto')}
            options={choix.options}
            crypto={crypto}
            surChoix={(nouvelle) => {
              choix.choisir(nouvelle);
              setAdresse('');
            }}
          />
        }
      >
        {solde && <PartsSolde solde={solde} decimales={crypto.decimales} surChoix={setSaisie} />}
      </CarteMontant>
      {erreur && <Bandeau ton="erreur" texte={erreur} />}
      <ChoixReseau reseaux={reseaux} valeur={reseau.code} surChoix={setCodeReseau} />
      <ChampAdresse
        libelle={t('echange.retirer.adresse')}
        reseau={reseau.code}
        valeur={adresse}
        surSaisie={(nouvelle) => {
          setAdresse(nouvelle);
          creation.reset();
        }}
        refusee={estAdresseRefusee}
      />
      <Bandeau ton="attention" texte={t('echange.retirer.attention')} />
      <Recapitulatif
        lignes={[
          {
            libelle: minimum
              ? t('echange.retirer.frais', { pourcentage, minimum: ecrireMontant(minimum, UNITE_MINIMUM, langue) })
              : t('echange.frais', { pourcentage }),
            valeur: textes.frais,
          },
          ...(delai ? [{ libelle: t('echange.delai'), valeur: delai }] : []),
          { libelle: t('echange.vousRecevez'), valeur: textes.recu, fort: true },
        ]}
      />
      {avecCode && (
        <Texte variante="caption" couleur="text2">
          {t('echange.retirer.codeAVenir')}
        </Texte>
      )}
      {autreErreur && <Bandeau ton="erreur" texte={messageErreur(autreErreur)} />}
    </EcranParcours>
  );
}
