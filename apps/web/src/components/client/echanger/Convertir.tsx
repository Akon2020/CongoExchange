'use client';

import { ArrowsClockwiseIcon, CheckCircleIcon } from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, BoutonTexte, LienBouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { useCotation, useCreationOperation, type EtatCotation } from '@/hooks/useEchange';
import { useMessageErreur } from '@/hooks/useErreurs';
import type { DetailOperation } from '@/lib/api/services';
import { estSuperieur, formaterAvecUnite, formaterDecimal, formaterQuantite } from '@/lib/format';
import { AttenteCryptos } from './AttenteCryptos';
import { ChampMontant, ChoixCrypto, lireMontant, MontantCalcule } from './ChampMontant';
import { attendu, concerneMontant, useErreurMontant, useSecondesAvantReleve, useTextesCotation } from './cotation';
import { Actions, BoutonInverser, DeuxColonnes, Lignes, PageParcours, Recapitulatif, Resultat } from './elements';
import { useChoixCrypto } from './useChoixCrypto';

export function Convertir() {
  const t = useTranslations('client.echange');
  const langue = useLocale();
  const messageErreur = useMessageErreur();
  const ecrire = useTextesCotation();
  const erreurMontant = useErreurMontant();
  // Convertir revient à vendre une crypto pour en acheter une autre.
  const choix = useChoixCrypto(({ venteActive }) => venteActive);
  const cibles = useChoixCrypto(({ achatActif }) => achatActif);
  const [saisie, setSaisie] = useState('');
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
  const creation = useCreationOperation(setTerminee);
  const { cotation } = cote;
  const textes = ecrire(cotation);
  const autreErreur = [cote.erreur, creation.error].find((e) => e && !concerneMontant(e));

  if (terminee) {
    return (
      <PageParcours titre={t('convertir.titre')} retour="/portefeuille">
        <ConversionTerminee
          operation={terminee}
          surNouvelle={() => {
            setSaisie('');
            setTerminee(undefined);
          }}
        />
      </PageParcours>
    );
  }
  if (!crypto || !cible) {
    return (
      <PageParcours titre={t('convertir.titre')} retour="/portefeuille">
        <AttenteCryptos choix={choix} />
      </PageParcours>
    );
  }

  const convertir = () => {
    if (!cotation || !montant.valeur) return;
    creation.mutate({
      type: 'conversion',
      corps: {
        symbole,
        symboleCible: cible.symbole,
        montantCrypto: montant.valeur,
        attendu: attendu(cotation),
      },
    });
  };
  const inverser = () => {
    choix.choisir(cible.symbole);
    cibles.choisir(symbole);
    setSaisie('');
  };

  return (
    <PageParcours titre={t('convertir.titre')} retour="/portefeuille">
      <DeuxColonnes>
        <Carte className="flex flex-col gap-4">
          <ChampMontant
            libelle={t('convertir.de')}
            saisie={saisie}
            surSaisie={setSaisie}
            unite={
              <ChoixCrypto
                libelle={t('convertir.cryptoDe')}
                valeur={symbole}
                options={choix.options}
                surChoix={choix.choisir}
              />
            }
            maximum={solde}
            aide={solde && t('disponible', { montant: formaterAvecUnite(solde, symbole, langue) })}
            erreur={erreurMontant(montant, depasse, cote.erreur, creation.error)}
          />
          <BoutonInverser libelle={t('convertir.inverser')} onClick={inverser} />
          <MontantCalcule
            libelle={t('convertir.vers')}
            unite={
              <ChoixCrypto
                libelle={t('convertir.cryptoVers')}
                valeur={cible.symbole}
                options={possibles}
                surChoix={cibles.choisir}
              />
            }
            valeur={cotation && formaterQuantite(cotation.montantRecu, langue)}
          />
          <FraicheurCours cote={cote} />
        </Carte>
        <Recapitulatif
          titre={t('recapitulatif')}
          lignes={[
            { libelle: t('cours'), valeur: ecrireTaux(cotation, langue) },
            { libelle: t('frais', { pourcentage: textes.pourcentage ?? '' }), valeur: textes.frais },
            { libelle: t('vousRecevez'), valeur: textes.recu, forte: true },
          ]}
        >
          {autreErreur && <Bandeau ton="erreur">{messageErreur(autreErreur)}</Bandeau>}
          <Bouton
            chargement={creation.isPending}
            disabled={!cotation || depasse || solde === undefined}
            onClick={convertir}
          >
            {t('convertir.confirmer')}
          </Bouton>
        </Recapitulatif>
      </DeuxColonnes>
    </PageParcours>
  );
}

type Taux = Pick<DetailOperation, 'symbole' | 'tauxConversion'> & { symboleCible?: string | null };

function ecrireTaux(operation: Taux | undefined, langue: string): string | undefined {
  if (!operation?.tauxConversion || !operation.symboleCible) return undefined;
  const taux = formaterDecimal(formaterChiffres(operation.tauxConversion), langue, 2);
  return `1 ${operation.symbole} = ${taux}\u00a0${operation.symboleCible}`;
}

/** Garde six chiffres utiles : un taux peut être très petit. */
function formaterChiffres(taux: string): string {
  const [entiers = '0', decimales = ''] = taux.split('.');
  const zeros = entiers === '0' ? (/^0*/.exec(decimales)?.[0].length ?? 0) : 0;
  return `${entiers}.${decimales.slice(0, zeros + 6)}`;
}

function FraicheurCours({ cote }: { cote: EtatCotation }) {
  const t = useTranslations('client.echange.convertir');
  const secondes = useSecondesAvantReleve(cote);
  if (secondes === null) return null;
  if (secondes === 0 && !cote.enReleve) {
    return (
      <div>
        <BoutonTexte onClick={() => void cote.relever()}>{t('actualiser')}</BoutonTexte>
      </div>
    );
  }
  return (
    <p className="flex items-center gap-2 text-caption font-normal text-text-2">
      <ArrowsClockwiseIcon className="size-4" aria-hidden />
      {t.rich('actualise', {
        secondes,
        fort: (texte) => <strong className="font-semibold text-text">{texte}</strong>,
      })}
    </p>
  );
}

function ConversionTerminee({ operation, surNouvelle }: { operation: DetailOperation; surNouvelle: () => void }) {
  const t = useTranslations('client.echange');
  const langue = useLocale();
  const ecrire = (valeur: string, unite: string) => formaterAvecUnite(valeur, unite, langue);
  const recu = ecrire(operation.montantRecu, operation.uniteRecue);
  return (
    <Carte className="mx-auto max-w-3xl">
      <Resultat
        icone={CheckCircleIcon}
        ton="succes"
        titre={t('convertir.terminee')}
        texte={t('convertir.termineeTexte', { montant: recu })}
      >
        <Lignes
          lignes={[
            { libelle: t('convertir.converti'), valeur: ecrire(operation.montantCrypto, operation.symbole) },
            { libelle: t('recu'), valeur: recu, forte: true },
            {
              libelle: t('coursApplique'),
              valeur: ecrireTaux({ ...operation, symboleCible: operation.cible?.symbole }, langue),
            },
            {
              libelle: t('frais', { pourcentage: `${formaterDecimal(operation.pourcentageFrais, langue)}\u00a0%` }),
              valeur: ecrire(operation.montantFrais, operation.uniteFrais),
            },
            { libelle: t('reference'), valeur: operation.reference },
          ]}
        />
        <div className="mt-6">
          <Actions>
            <LienBouton href="/portefeuille">{t('voirPortefeuille')}</LienBouton>
            <Bouton variante="contour" onClick={surNouvelle}>
              {t('convertir.nouvelle')}
            </Bouton>
          </Actions>
        </div>
      </Resultat>
    </Carte>
  );
}
