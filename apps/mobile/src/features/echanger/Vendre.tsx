import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useOperationsOuvertes } from '@/components/metier/operations';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Radio } from '@/components/ui/Controles';
import { LienTexte } from '@/components/ui/LienTexte';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { ArrowSquareInIcon, WalletIcon } from '@/components/ui/icones';
import { FeuilleComptes, useCompteChoisi } from '@/features/mobileMoney/ChoixCompte';
import type { CompteMobileMoney } from '@/features/mobileMoney/requetes';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useRetourMateriel } from '@/hooks/useRetourMateriel';
import { usePreferences } from '@/services/preferences';
import { creerStyles, radius, size, space, useTheme } from '@/theme';
import { estSuperieur, formaterQuantite } from '@/utils/montants';
import { ChoixReseau } from './AdresseCrypto';
import { ChoixCrypto } from './ChoixCrypto';
import {
  attendu,
  concerneMontant,
  DEVISE_ORDRES,
  ecrireMontant,
  lireMontant,
  useErreurMontant,
  useTextesCotation,
} from './cotation';
import {
  AttenteCryptos,
  CarteCalcul,
  CarteMontant,
  EcranParcours,
  PaireMontants,
  passerA,
  PuceUnite,
  Recapitulatif,
  Sens,
  suivreNouvelle,
} from './elements';
import { PartsSolde } from './PartsSolde';
import { useCotation, useCreationOperation } from './requetes';
import { reseauxOuverts, useChoixCrypto } from './useChoixCrypto';

type Source = 'portefeuille' | 'externe';

export function Vendre() {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const ouvertes = useOperationsOuvertes();
  const messageErreur = useMessageErreur();
  const ecrire = useTextesCotation();
  const erreurMontant = useErreurMontant();
  const choix = useChoixCrypto(({ venteActive }) => venteActive);
  const { compte, choisir: choisirCompte } = useCompteChoisi();
  const [reception, setReception] = useState(false);
  const [moyens, setMoyens] = useState(false);
  const [saisie, setSaisie] = useState('');
  const [sourceChoisie, setSource] = useState<Source>();
  const [codeReseau, setCodeReseau] = useState('');

  const { crypto, solde } = choix;
  const symbole = crypto?.symbole ?? '';
  const reseaux = reseauxOuverts(crypto);
  const reseau = reseaux.find(({ code }) => code === codeReseau) ?? reseaux[0];
  // Un client sans solde vend forcément des cryptos venues d'ailleurs.
  const source = reseau ? (sourceChoisie ?? (solde === '0' ? 'externe' : 'portefeuille')) : 'portefeuille';
  const depuisPortefeuille = source === 'portefeuille';
  const montant = lireMontant(saisie, langue);
  const depasse =
    depuisPortefeuille && solde !== undefined && montant.valeur !== null && estSuperieur(montant.valeur, solde);
  const cote = useCotation(crypto && montant.valeur ? { type: 'vente', symbole, montant: montant.valeur } : null);
  const creation = useCreationOperation(suivreNouvelle);
  const { cotation } = cote;
  const textes = ecrire(cotation);
  const erreur = erreurMontant(montant, depasse, cote.erreur, creation.error);
  const autreErreur = [cote.erreur, creation.error].find((e) => e && !concerneMontant(e));
  const reculer = () => {
    if (!creation.isPending) setReception(false);
  };
  useRetourMateriel(reception ? reculer : undefined);

  const titre = t('echanger.vendre.titre');
  if (!crypto) return <AttenteCryptos choix={choix} titre={titre} />;

  const vendre = () => {
    if (!cotation || !montant.valeur || !compte) return;
    creation.mutate({
      type: 'vente',
      corps: {
        symbole,
        montantCrypto: montant.valeur,
        idCompteMobileMoney: compte.idCompteMobileMoney,
        depuisPortefeuille,
        ...(!depuisPortefeuille && reseau && { reseau: reseau.code }),
        attendu: attendu(cotation),
      },
    });
  };
  const etape = {
    numero: reception ? 2 : 1,
    total: depuisPortefeuille ? 2 : 3,
    nom: t(reception ? 'echange.etapes.reception' : 'echange.etapes.montant'),
  };
  const lignes = [
    { libelle: t('echange.cours'), valeur: textes.cours },
    {
      libelle: t('echange.vousVendez'),
      valeur: montant.valeur ? ecrireMontant(montant.valeur, symbole, langue) : undefined,
    },
    { libelle: t('echange.fraisService', { pourcentage: textes.pourcentage }), valeur: textes.frais },
    { libelle: t('echange.vousRecevez'), valeur: textes.recu, fort: true },
  ];
  const alerte = autreErreur && <Bandeau ton="erreur" texte={messageErreur(autreErreur)} />;
  const comptes = (
    <FeuilleComptes
      ouverte={moyens}
      surFermeture={() => setMoyens(false)}
      titre={t('echange.recevoirSur')}
      compte={compte}
      surChoix={choisirCompte}
    />
  );

  if (reception) {
    return (
      <EcranParcours
        titre={titre}
        etape={etape}
        surRetour={reculer}
        pied={
          <Bouton
            libelle={t(depuisPortefeuille ? 'echange.vendre.confirmer' : 'commun.continuer')}
            chargement={creation.isPending || creation.isSuccess}
            disabled={!cotation || !compte || !ouvertes || depasse || (depuisPortefeuille && solde === undefined)}
            onPress={vendre}
          />
        }
      >
        <CarteCompte compte={compte} surChangement={() => setMoyens(true)} />
        <Bandeau ton="attention" texte={t('echange.vendre.nomDuCompte')} />
        {!depuisPortefeuille && reseau && (
          <ChoixReseau reseaux={reseaux} valeur={reseau.code} surChoix={setCodeReseau} />
        )}
        <Recapitulatif lignes={lignes} />
        {erreur && <Bandeau ton="erreur" texte={erreur} />}
        {alerte}
        {comptes}
      </EcranParcours>
    );
  }

  return (
    <EcranParcours
      titre={titre}
      etape={etape}
      pied={
        <Bouton
          libelle={t('commun.continuer')}
          disabled={!cotation || depasse || !ouvertes}
          onPress={() => setReception(true)}
        />
      }
    >
      <Sens actif="vendre" symbole={symbole} />
      <PaireMontants
        haut={
          <CarteMontant
            libelle={t('echange.vousVendez')}
            saisie={saisie}
            surSaisie={setSaisie}
            enErreur={erreur !== undefined}
            aide={
              depuisPortefeuille && solde
                ? t('echange.disponible', { montant: ecrireMontant(solde, symbole, langue) })
                : undefined
            }
            unite={
              <ChoixCrypto
                libelle={t('echange.vousVendez')}
                options={choix.options}
                crypto={crypto}
                surChoix={choix.choisir}
              />
            }
          >
            {depuisPortefeuille && solde && (
              <PartsSolde solde={solde} decimales={crypto.decimales} surChoix={setSaisie} />
            )}
          </CarteMontant>
        }
        bas={
          <CarteCalcul
            libelle={t('echange.vousRecevez')}
            unite={
              <PuceUnite
                libelle={t('echange.recevoirSur')}
                visuel={
                  <PastilleOperateur
                    nom={compte?.operateur.nom ?? DEVISE_ORDRES}
                    couleur={compte?.operateur.couleurMarque ?? null}
                    taille={32}
                  />
                }
                titre={DEVISE_ORDRES}
                detail={compte?.operateur.nom ?? t('echange.choisirMoyen')}
                onPress={() => setMoyens(true)}
              />
            }
            valeur={cotation && formaterQuantite(cotation.montantRecu, langue)}
            releve={textes.releve}
          />
        }
        erreur={erreur}
        inverser={{ libelle: t('echange.inverser'), onPress: () => passerA('acheter', symbole) }}
      />
      {reseau && <ChoixSource valeur={source} surChoix={setSource} symbole={symbole} />}
      {cotation && <Recapitulatif lignes={lignes} />}
      {alerte}
      {comptes}
    </EcranParcours>
  );
}

/** Compte qui recevra l'argent. */
function CarteCompte({ compte, surChangement }: { compte?: CompteMobileMoney; surChangement: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: space[1] }}>
      <Texte variante="label" couleur="text2">
        {t('echange.recevoirSur')}
      </Texte>
      {compte ? (
        <Carte style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <PastilleOperateur nom={compte.operateur.nom} couleur={compte.operateur.couleurMarque} />
          <View style={{ flex: 1 }}>
            <Texte variante="subtitle">{compte.operateur.nom}</Texte>
            <Texte variante="caption" couleur="text2">
              {`${compte.numeroMasque} · ${compte.nomTitulaire}`}
            </Texte>
          </View>
          <LienTexte libelle={t('echange.changer')} nom={t('echange.choisirMoyen')} onPress={surChangement} />
        </Carte>
      ) : (
        <Bouton libelle={t('mobileMoney.ajouter')} variante="contour" onPress={surChangement} />
      )}
    </View>
  );
}

const SOURCES = [
  { valeur: 'portefeuille', icone: WalletIcon },
  { valeur: 'externe', icone: ArrowSquareInIcon },
] as const;

function ChoixSource(props: { valeur: Source; surChoix: (source: Source) => void; symbole: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const libelle = t('echange.vendre.source.libelle', { symbole: props.symbole });
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={libelle} style={{ gap: space[1] }}>
      <Texte variante="label" couleur="text2">
        {libelle}
      </Texte>
      {SOURCES.map(({ valeur, icone: IconeSource }) => {
        const actif = valeur === props.valeur;
        const [titre, texte] = [t(`echange.vendre.source.${valeur}.titre`), t(`echange.vendre.source.${valeur}.texte`)];
        return (
          <Pression
            key={valeur}
            accessibilityRole="radio"
            accessibilityLabel={`${titre}, ${texte}`}
            accessibilityState={{ checked: actif }}
            onPress={() => props.surChoix(valeur)}
            style={[styles.source, actif && styles.sourceActive]}
          >
            <IconeSource size={22} color={couleurs.text} />
            <View style={{ flex: 1 }}>
              <Texte variante="subtitle">{titre}</Texte>
              <Texte variante="caption" couleur="text2">
                {texte}
              </Texte>
            </View>
            <Radio actif={actif} />
          </Pression>
        );
      })}
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  source: {
    minHeight: size.listRow,
    paddingHorizontal: space[3],
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: couleurs.border,
    backgroundColor: couleurs.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  sourceActive: { borderColor: couleurs.primary },
}));
