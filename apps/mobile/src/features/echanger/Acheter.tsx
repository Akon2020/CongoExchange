import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useOperationsOuvertes } from '@/components/metier/operations';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { CaseACocher, Segments } from '@/components/ui/Controles';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { useParametreNombre, useParametreTexte } from '@/features/configuration/useParametres';
import { FeuilleComptes, useCompteChoisi } from '@/features/mobileMoney/ChoixCompte';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useRetourMateriel } from '@/hooks/useRetourMateriel';
import { usePreferences } from '@/services/preferences';
import { ressembleAdresse } from '@/utils/adresses';
import { abregerAdresse, formaterQuantite } from '@/utils/montants';
import { ChampAdresse, ChoixReseau } from './AdresseCrypto';
import { ChoixCrypto } from './ChoixCrypto';
import {
  attendu,
  champRefuse,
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
  GrandMontant,
  PaireMontants,
  passerA,
  PuceUnite,
  Recapitulatif,
  Sens,
  suivreNouvelle,
} from './elements';
import { useCotation, useCreationOperation } from './requetes';
import { reseauxOuverts, useChoixCrypto } from './useChoixCrypto';

const ETAPES = ['montant', 'adresse', 'confirmation'] as const;

export function Acheter() {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const ouvertes = useOperationsOuvertes();
  const messageErreur = useMessageErreur();
  const ecrire = useTextesCotation();
  const erreurMontant = useErreurMontant();
  const minimum = useParametreTexte('limites.achat.minimum');
  const delai = useParametreNombre('ordres.delaiPaiementMinutes');
  const choix = useChoixCrypto(({ achatActif }) => achatActif);
  const { compte, choisir: choisirCompte } = useCompteChoisi();
  const [rang, setRang] = useState(0);
  const [saisie, setSaisie] = useState('');
  const [moyens, setMoyens] = useState(false);
  const [destination, setDestination] = useState<'portefeuille' | 'externe'>('portefeuille');
  const [codeReseau, setCodeReseau] = useState('');
  const [adresse, setAdresse] = useState('');
  const [adresseVerifiee, setAdresseVerifiee] = useState(false);

  const { crypto } = choix;
  const symbole = crypto?.symbole ?? '';
  const reseaux = reseauxOuverts(crypto);
  const reseau = reseaux.find(({ code }) => code === codeReseau) ?? reseaux[0];
  const externe = destination === 'externe' ? reseau : undefined;
  const montant = lireMontant(saisie, langue);
  const cote = useCotation(crypto && montant.valeur ? { type: 'achat', symbole, montant: montant.valeur } : null);
  const creation = useCreationOperation(suivreNouvelle);
  const { cotation } = cote;
  const textes = ecrire(cotation);
  const erreur = erreurMontant(montant, false, cote.erreur, creation.error);
  const autreErreur = [cote.erreur, creation.error].find((e) => e && !concerneMontant(e));
  const reculer = rang > 0 && !creation.isPending ? () => setRang(rang - 1) : undefined;
  useRetourMateriel(rang > 0 ? (reculer ?? (() => undefined)) : undefined);

  const titre = t('echanger.acheter.titre');
  if (!crypto) return <AttenteCryptos choix={choix} titre={titre} />;

  const nomEtape = ETAPES[rang] ?? 'montant';
  const etape = { numero: rang + 1, total: ETAPES.length, nom: t(`echange.etapes.${nomEtape}`) };
  const alerte = autreErreur && (
    <Bandeau
      ton="erreur"
      texte={
        champRefuse(autreErreur, 'adresseReception') && externe
          ? t('echange.adresseInvalide', { reseau: externe.code })
          : messageErreur(autreErreur)
      }
    />
  );
  const payer = () => {
    if (!cotation || !montant.valeur || !compte) return;
    creation.mutate({
      type: 'achat',
      corps: {
        symbole,
        montantFiat: montant.valeur,
        idCompteMobileMoney: compte.idCompteMobileMoney,
        ...(externe && { adresseReception: adresse, reseau: externe.code }),
        attendu: attendu(cotation),
      },
    });
  };
  const frais = { libelle: t('echange.fraisService', { pourcentage: textes.pourcentage }), valeur: textes.frais };

  if (nomEtape === 'adresse') {
    return (
      <EcranParcours
        titre={titre}
        etape={etape}
        surRetour={reculer}
        pied={
          <Bouton
            libelle={t('echange.verifier')}
            disabled={!cotation || (externe && !ressembleAdresse(externe.code, adresse))}
            onPress={() => setRang(2)}
          />
        }
      >
        {reseau && (
          <Segments
            libelle={t('echange.adresseReception')}
            options={[
              { valeur: 'portefeuille', libelle: t('operations.portefeuille') },
              { valeur: 'externe', libelle: t('echange.autreAdresse') },
            ]}
            valeur={destination}
            surChangement={setDestination}
          />
        )}
        {externe ? (
          <>
            <Bandeau ton="attention" texte={t('echange.reseauUnique', { reseau: externe.nom })} />
            <ChoixReseau reseaux={reseaux} valeur={externe.code} surChoix={setCodeReseau} />
            <ChampAdresse
              libelle={t('echange.adresseDe', { symbole, reseau: externe.code })}
              reseau={externe.code}
              valeur={adresse}
              surSaisie={(nouvelle) => {
                setAdresse(nouvelle);
                setAdresseVerifiee(false);
                creation.reset();
              }}
              refusee={champRefuse(creation.error, 'adresseReception')}
            />
          </>
        ) : (
          <Bandeau texte={t('echange.porteMonnaie', { symbole })} />
        )}
        <Recapitulatif
          lignes={[
            { libelle: t('echange.vousPayez'), valeur: textes.total },
            { libelle: t('echange.vousRecevez'), valeur: textes.recu },
            ...(externe ? [{ libelle: t('echange.reseau'), valeur: externe.nom }] : []),
          ]}
        />
      </EcranParcours>
    );
  }

  if (nomEtape === 'confirmation') {
    return (
      <EcranParcours
        titre={titre}
        etape={etape}
        surRetour={reculer}
        pied={
          <Bouton
            libelle={t('echange.acheter.confirmer')}
            chargement={creation.isPending || creation.isSuccess}
            disabled={!cotation || !compte || !ouvertes || (externe && !adresseVerifiee)}
            onPress={payer}
          />
        }
      >
        <GrandMontant libelle={t('echange.vousRecevez')} montant={textes.recu} note={externe?.nom} />
        <Recapitulatif
          lignes={[
            {
              libelle: t('echange.moyenPaiement'),
              valeur: compte && `${compte.operateur.nom} · ${compte.numeroMasque}`,
            },
            {
              libelle: t('echange.montant'),
              valeur: montant.valeur ? ecrireMontant(montant.valeur, DEVISE_ORDRES, langue) : undefined,
            },
            frais,
            { libelle: t('echange.cours'), valeur: textes.cours },
            {
              libelle: t('echange.adresseReception'),
              valeur: externe ? abregerAdresse(adresse) : t('echange.monPortefeuille'),
            },
            { libelle: t('echange.totalAPayer'), valeur: textes.total, fort: true },
          ]}
        />
        {erreur && <Bandeau ton="erreur" texte={erreur} />}
        {alerte}
        {externe && (
          <CaseACocher
            libelle={t('echange.acheter.adresseVerifiee')}
            valeur={adresseVerifiee}
            surChangement={setAdresseVerifiee}
          />
        )}
        {delai !== undefined && <Bandeau texte={t('echange.acheter.coursBloque', { minutes: delai })} />}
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
          disabled={!cotation || !compte || !ouvertes}
          onPress={() => setRang(1)}
        />
      }
    >
      <Sens actif="acheter" symbole={symbole} />
      <PaireMontants
        haut={
          <CarteMontant
            libelle={t('echange.vousPayez')}
            saisie={saisie}
            surSaisie={setSaisie}
            enErreur={erreur !== undefined}
            aide={minimum && t('echange.minimum', { montant: ecrireMontant(minimum, DEVISE_ORDRES, langue) })}
            unite={
              <PuceUnite
                libelle={t('echange.payerAvec')}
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
          />
        }
        bas={
          <CarteCalcul
            libelle={t('echange.vousRecevez')}
            unite={
              <ChoixCrypto
                libelle={t('echange.vousRecevez')}
                options={choix.options}
                crypto={crypto}
                surChoix={(nouvelle) => {
                  choix.choisir(nouvelle);
                  // Une adresse ne vaut que pour la crypto et le réseau choisis avec elle.
                  setDestination('portefeuille');
                  setAdresse('');
                }}
              />
            }
            valeur={cotation && formaterQuantite(cotation.montantRecu, langue)}
            releve={textes.releve}
          />
        }
        erreur={erreur}
        inverser={{ libelle: t('echange.inverser'), onPress: () => passerA('vendre', symbole) }}
      />
      {cotation && (
        <Recapitulatif
          lignes={[
            { libelle: t('echange.cours'), valeur: textes.cours },
            frais,
            { libelle: t('echange.totalAPayer'), valeur: textes.total, fort: true },
          ]}
        />
      )}
      {alerte}
      {compte ? (
        <Bandeau texte={t('echange.acheterTexte', { operateur: compte.operateur.nom })} />
      ) : (
        <Bandeau texte={t('mobileMoney.aucun')} />
      )}
      <FeuilleComptes
        ouverte={moyens}
        surFermeture={() => setMoyens(false)}
        titre={t('echange.payerAvec')}
        compte={compte}
        surChoix={choisirCompte}
      />
    </EcranParcours>
  );
}
