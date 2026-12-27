'use client';

import { CaretRightIcon, ClockCounterClockwiseIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Carte } from '@/components/ui/Carte';
import { useCryptos, useNiveaux, useParametres } from '@/hooks/useConfiguration';
import { Link } from '@/i18n/navigation';
import type { CryptoGestion, NiveauGestion, Parametre } from '@/lib/api/services';
import { ChampReglage, EtatReglage, LigneReglage } from './ChampReglage';
import { AttenteDonnees, EcranReglages, FeuilleReglages } from './EcranReglages';
import { reglageChamp, reglageParametre } from './reglages';
import { useAfficherValeur, useNommerChamp } from './textes';
import { useBrouillonPartage } from './useBrouillon';

export function ReglesLimites() {
  const parametres = useParametres();
  const niveaux = useNiveaux();
  const cryptos = useCryptos();
  if (!parametres.data || !niveaux.data || !cryptos.data) {
    return <AttenteDonnees lectures={[parametres, niveaux, cryptos]} />;
  }
  return (
    <EcranReglages>
      <Contenu parametres={parametres.data} niveaux={niveaux.data} cryptos={cryptos.data} />
    </EcranReglages>
  );
}

interface Donnees {
  parametres: Parametre[];
  niveaux: NiveauGestion[];
  cryptos: CryptoGestion[];
}

function Contenu({ parametres, niveaux, cryptos }: Donnees) {
  const t = useTranslations('configuration.reglesLimites');
  const commun = useTranslations('configuration');
  const groupe = (nom: string) => parametres.filter((parametre) => parametre.groupe === nom);
  const depots = cryptos.flatMap(({ symbole, reseaux }) =>
    reseaux
      .filter(({ estActif }) => estActif)
      .map(({ idCryptoReseau, code, depotMinimum }) => {
        const libelle = t('depot', { crypto: symbole, reseau: code });
        const complement = { unite: symbole, description: t('depotTexte') };
        return reglageChamp('cryptoReseaux', idCryptoReseau, 'depotMinimum', libelle, depotMinimum, complement);
      }),
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body-small text-text-2">{t('introduction')}</p>
        <Link
          href="/admin/configuration/modifications"
          className="flex min-h-12 items-center gap-2 rounded-full bg-surface-2 px-4 text-label text-text-2 bureau:min-h-8"
        >
          <ClockCounterClockwiseIcon className="size-4" aria-hidden />
          {commun('historique')}
        </Link>
      </div>
      <div className="grid items-start gap-4 tablette:gap-5 bureau:grid-cols-2">
        <Carte>
          <h2 className="mb-2.5 text-h3">{t('montants')}</h2>
          {[...groupe('limites').map((parametre) => reglageParametre(parametre)), ...depots].map((reglage) => (
            <LigneReglage key={reglage.id} reglage={reglage} />
          ))}
        </Carte>
        <Carte>
          <h2 className="mb-2.5 text-h3">{t('securite')}</h2>
          {[...groupe('securite'), ...groupe('delais')].map((parametre) => (
            <LigneReglage key={parametre.cle} reglage={reglageParametre(parametre)} />
          ))}
        </Carte>
      </div>
      <Carte>
        <h2 className="mb-2 text-h3">{t('plafonds')}</h2>
        <Plafonds niveaux={niveaux} />
      </Carte>
    </>
  );
}

function Plafonds({ niveaux }: { niveaux: NiveauGestion[] }) {
  const t = useTranslations('configuration.reglesLimites');
  const commun = useTranslations('configuration');
  const nommer = useNommerChamp();
  const { afficher } = useAfficherValeur();
  const { modifie } = useBrouillonPartage();
  const [ouvert, setOuvert] = useState<string | null>(null);
  const lignes = niveaux.map((niveau) => {
    const champ = (nom: 'plafondAchatJourUsd' | 'plafondRetraitJourUsdt') =>
      reglageChamp(
        'niveauxVerification',
        niveau.idNiveauVerification,
        nom,
        `${niveau.libelle} · ${nommer(nom)}`,
        niveau[nom],
      );
    return { niveau, achat: champ('plafondAchatJourUsd'), retrait: champ('plafondRetraitJourUsdt') };
  });
  const montant = (valeur: string, unite: string) =>
    valeur === '0' ? t('interdit') : afficher(valeur, { type: 'taux', unite });

  return (
    <>
      <ul className="tablette:hidden">
        {lignes.map(({ niveau, achat, retrait }) => (
          <li key={niveau.niveau} className="border-b border-divider last:border-b-0">
            <button
              type="button"
              onClick={() => setOuvert(niveau.idNiveauVerification)}
              className="flex min-h-15 w-full items-center gap-3 py-2.5 text-left"
            >
              {(modifie(achat) || modifie(retrait)) && (
                <span aria-hidden className="size-2 shrink-0 rounded-full bg-primary" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-body-small font-semibold">{niveau.libelle}</span>
                <span className="block text-caption font-medium text-text-2">{niveau.conditions}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-body-small font-semibold">
                  {montant(niveau.plafondAchatJourUsd, 'USD')}
                </span>
                <span className="block text-caption font-medium text-text-2">
                  {t('retrait', { valeur: montant(niveau.plafondRetraitJourUsdt, 'USDT') })}
                </span>
              </span>
              <CaretRightIcon className="size-4 shrink-0 text-text-3" aria-hidden />
              <span className="sr-only">{commun('modifier')}</span>
            </button>
            <FeuilleReglages
              titre={niveau.libelle}
              ouverte={ouvert === niveau.idNiveauVerification}
              surFermeture={() => setOuvert(null)}
              reglages={[achat, retrait]}
              zero={t('interdit')}
            />
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left text-body-small tablette:table">
        <thead>
          <tr className="border-b border-divider text-overline text-text-2 uppercase">
            <th className="px-3 py-2.5">{t('colonnes.niveau')}</th>
            <th className="px-3 py-2.5">{t('colonnes.condition')}</th>
            <th className="w-1/4 px-3 py-2.5">{nommer('plafondAchatJourUsd')}</th>
            <th className="w-1/4 px-3 py-2.5">{nommer('plafondRetraitJourUsdt')}</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map(({ niveau, achat, retrait }) => (
            <tr key={niveau.niveau} className="border-b border-divider last:border-b-0">
              <td className="px-3 py-3 font-bold whitespace-nowrap">{niveau.libelle}</td>
              <td className="px-3 py-3 text-text-2">{niveau.conditions}</td>
              {[achat, retrait].map((reglage) => (
                <td key={reglage.id} className="px-3 py-3 align-top">
                  <ChampReglage reglage={reglage} zero={t('interdit')} className="w-full min-w-37" />
                  <EtatReglage reglage={reglage} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
