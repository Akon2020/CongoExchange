'use client';

import { ChartLineUpIcon, TrendDownIcon, TrendUpIcon } from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { EnTeteClient } from '@/components/client/EnTeteClient';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { LienBouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Puce } from '@/components/ui/Controles';
import { EtatVide, Squelette, SqueletteLignes } from '@/components/ui/Etats';
import { Etiquette } from '@/components/ui/Etiquette';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { useHistorique, useMarche, type PeriodeCours } from '@/hooks/useActifs';
import { useParametresPublics } from '@/hooks/useDonnees';
import type { DetailMarche as Marche } from '@/lib/api/services';
import { abregerMontant, formaterDecimal, formaterPrix, formaterVariation } from '@/lib/format';
import { BoutonFavori } from './BoutonFavori';

const ATTENTE = <Squelette className="h-full rounded-lg" />;
const GraphiqueCours = dynamic(() => import('./GraphiqueCours'), { ssr: false, loading: () => ATTENTE });

const PERIODES = ['24h', '7j', '1m', '3m', '1a'] as const satisfies PeriodeCours[];

export function DetailMarche({ symbole }: { symbole: string }) {
  const marche = useMarche(symbole);
  return (
    <>
      <EnTeteClient titre={marche.data?.nom ?? symbole} retour="/marches" />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        {marche.data ? (
          <Contenu marche={marche.data} />
        ) : (
          <Carte>
            {marche.error ? (
              <ErreurChargement erreur={marche.error} surNouvelEssai={marche.refetch} />
            ) : (
              <SqueletteLignes nombre={6} />
            )}
          </Carte>
        )}
      </main>
    </>
  );
}

function Contenu({ marche }: { marche: Marche }) {
  return (
    <div className="grid items-start gap-4 bureau:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        <Cours marche={marche} />
        <Statistiques marche={marche} />
      </div>
      <Actions marche={marche} />
    </div>
  );
}

function Cours({ marche: { symbole, nom, prixUsd, variation24h } }: { marche: Marche }) {
  const t = useTranslations('client.marches');
  const langue = useLocale();
  const [periode, setPeriode] = useState<PeriodeCours>('7j');
  const enBaisse = variation24h?.startsWith('-') ?? false;
  return (
    <Carte>
      <div className="flex items-center gap-3">
        <LogoCrypto symbole={symbole} />
        <div className="min-w-0 flex-1">
          <p className="text-subtitle">{nom}</p>
          <p className="text-caption font-normal text-text-2">{symbole}</p>
        </div>
        <BoutonFavori symbole={symbole} nom={nom} rond />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        {prixUsd ? (
          <p className="text-display">{formaterPrix(prixUsd, '$', langue)}</p>
        ) : (
          <p className="text-h2 text-text-2">{t('sansCours')}</p>
        )}
        {variation24h && (
          <Etiquette ton={enBaisse ? 'danger' : 'success'} icone={enBaisse ? TrendDownIcon : TrendUpIcon}>
            {t('variation24h', { variation: formaterVariation(variation24h, langue) })}
          </Etiquette>
        )}
      </div>
      <div role="group" aria-label={t('periode')} className="mt-4 flex flex-wrap gap-2">
        {PERIODES.map((nomPeriode) => (
          <Puce key={nomPeriode} active={nomPeriode === periode} onClick={() => setPeriode(nomPeriode)}>
            {t(`periodes.${nomPeriode}`)}
          </Puce>
        ))}
      </div>
      <Historique symbole={symbole} nom={nom} periode={periode} />
    </Carte>
  );
}

function Historique({ symbole, nom, periode }: { symbole: string; nom: string; periode: PeriodeCours }) {
  const t = useTranslations('client.marches');
  const langue = useLocale();
  const { data: points, error, refetch } = useHistorique(symbole, periode);
  if (error && !points) return <ErreurChargement erreur={error} surNouvelEssai={refetch} />;

  const [premier, dernier] = [points?.[0], points?.at(-1)];
  if (points && (points.length < 2 || !premier || !dernier)) {
    return <EtatVide icone={ChartLineUpIcon} titre={t('graphique.vide')} texte={t('graphique.videTexte')} />;
  }
  return (
    <div
      role="img"
      aria-label={
        premier && dernier
          ? t('graphique.resume', {
              nom,
              debut: formaterPrix(premier.prixUsd, '$', langue),
              fin: formaterPrix(dernier.prixUsd, '$', langue),
            })
          : t('graphique.titre', { nom })
      }
      className="mt-4 h-65 tablette:h-80"
    >
      {points && premier && dernier ? (
        <GraphiqueCours points={points} enBaisse={Number(dernier.prixUsd) < Number(premier.prixUsd)} />
      ) : (
        ATTENTE
      )}
    </div>
  );
}

function Statistiques({ marche }: { marche: Marche }) {
  const t = useTranslations('client.marches');
  const langue = useLocale();
  const { plusHaut24hUsd, plusBas24hUsd, volume24hUsd, capitalisationUsd, rangCapitalisation } = marche;
  const prix = (valeur: string | null) => valeur && formaterPrix(valeur, '$', langue);
  const abrege = (valeur: string | null) => valeur && abregerMontant(valeur, '$', langue);
  const lignes = [
    { cle: 'plusHaut', valeur: prix(plusHaut24hUsd) },
    { cle: 'plusBas', valeur: prix(plusBas24hUsd) },
    { cle: 'volume', valeur: abrege(volume24hUsd) },
    { cle: 'capitalisation', valeur: abrege(capitalisationUsd) },
    { cle: 'rang', valeur: rangCapitalisation && t('statistiques.numero', { rang: rangCapitalisation }) },
  ] as const;
  return (
    <Carte>
      <h2 className="mb-1 text-h3">{t('statistiques.titre')}</h2>
      <dl>
        {lignes.map(({ cle, valeur }) => (
          <LigneDetail key={cle} libelle={t(`statistiques.${cle}`)}>
            {valeur ?? <span className="font-normal text-text-3">{t('indisponible')}</span>}
          </LigneDetail>
        ))}
      </dl>
    </Carte>
  );
}

function Actions({ marche: { symbole, nom, prixUsd, achatActif, venteActive } }: { marche: Marche }) {
  const t = useTranslations('client.marches');
  const langue = useLocale();
  const { data: parametres } = useParametresPublics();
  if (!achatActif && !venteActive) {
    return (
      <Carte>
        <h2 className="text-h3">{t('suivi')}</h2>
        <p className="mt-2 text-body-small text-text-2">{t('suiviTexte', { nom })}</p>
      </Carte>
    );
  }
  const frais = (cle: 'achat' | 'vente') => {
    const valeur = parametres?.[`frais.${cle}.pourcentage`];
    return typeof valeur === 'string' && `${formaterDecimal(valeur, langue)}\u00a0%`;
  };
  return (
    <Carte>
      <h2 className="mb-1 text-h3">{t('echanger', { symbole })}</h2>
      <dl>
        {prixUsd && (
          <LigneDetail libelle={t('cours')}>{`1 ${symbole} = ${formaterPrix(prixUsd, 'USD', langue)}`}</LigneDetail>
        )}
        {achatActif && frais('achat') && <LigneDetail libelle={t('fraisAchat')}>{frais('achat')}</LigneDetail>}
        {venteActive && frais('vente') && <LigneDetail libelle={t('fraisVente')}>{frais('vente')}</LigneDetail>}
      </dl>
      <div className="mt-4 flex flex-col gap-3">
        {achatActif && <LienBouton href={`/acheter?crypto=${symbole}`}>{t('acheter')}</LienBouton>}
        {venteActive && (
          <LienBouton href={`/vendre?crypto=${symbole}`} variante="secondaire">
            {t('vendre')}
          </LienBouton>
        )}
      </div>
    </Carte>
  );
}
