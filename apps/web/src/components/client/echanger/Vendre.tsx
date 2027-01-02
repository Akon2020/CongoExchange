'use client';

import { ArrowSquareInIcon, WalletIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { ChoixCompte, useCompteChoisi } from '@/components/client/mobileMoney/ChoixCompte';
import { lienOperation } from '@/components/client/operations/textes';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { useCotation, useCreationOperation } from '@/hooks/useEchange';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useRouter } from '@/i18n/navigation';
import { estSuperieur, formaterAvecUnite, formaterQuantite } from '@/lib/format';
import { AttenteCryptos } from './AttenteCryptos';
import { ChoixReseau, reseauxOuverts } from './ChampAdresse';
import { ChampMontant, ChoixCrypto, DEVISE_ORDRES, lireMontant, MontantCalcule, UniteFixe } from './ChampMontant';
import { attendu, concerneMontant, useErreurMontant, useTextesCotation } from './cotation';
import { DeuxColonnes, Etapes, LienInverser, OngletsSens, PageParcours, Recapitulatif } from './elements';
import { useChoixCrypto } from './useChoixCrypto';

type Source = 'portefeuille' | 'externe';

export function Vendre() {
  const t = useTranslations('client.echange');
  const langue = useLocale();
  const routeur = useRouter();
  const messageErreur = useMessageErreur();
  const ecrire = useTextesCotation();
  const erreurMontant = useErreurMontant();
  const choix = useChoixCrypto(({ venteActive }) => venteActive);
  const { compte, choisir: choisirCompte } = useCompteChoisi();
  const [saisie, setSaisie] = useState('');
  const [sourceChoisie, setSource] = useState<Source>();
  const [codeReseau, setCodeReseau] = useState<string>();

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
  const creation = useCreationOperation(({ reference }) => routeur.push(lienOperation(reference)));
  const { cotation } = cote;
  const textes = ecrire(cotation);
  const autreErreur = [cote.erreur, creation.error].find((e) => e && !concerneMontant(e));

  if (!crypto) {
    return (
      <PageParcours titre={t('vendre.titre')} retour="/tableau-de-bord">
        <AttenteCryptos choix={choix} />
      </PageParcours>
    );
  }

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

  return (
    <PageParcours titre={t('vendre.titre')} retour="/tableau-de-bord">
      <DeuxColonnes>
        <Carte className="flex flex-col gap-4">
          <Etapes etape={1} total={depuisPortefeuille ? 2 : 3} nom={t('vendre.etapeMontant')} />
          <OngletsSens actif="vendre" symbole={symbole} />
          <ChampMontant
            libelle={t('vousVendez')}
            saisie={saisie}
            surSaisie={setSaisie}
            unite={
              <ChoixCrypto libelle={t('crypto')} valeur={symbole} options={choix.options} surChoix={choix.choisir} />
            }
            maximum={depuisPortefeuille ? solde : undefined}
            aide={
              depuisPortefeuille && solde
                ? t('disponible', { montant: formaterAvecUnite(solde, symbole, langue) })
                : undefined
            }
            erreur={erreurMontant(montant, depasse, cote.erreur, creation.error)}
          />
          <LienInverser libelle={t('passerAchat')} href={`/acheter?crypto=${symbole}`} />
          <MontantCalcule
            libelle={t('vousRecevez')}
            unite={<UniteFixe unite={DEVISE_ORDRES} />}
            valeur={cotation && formaterQuantite(cotation.montantRecu, langue)}
          />
          {reseau && <ChoixSource valeur={source} surChoix={setSource} symbole={symbole} />}
          {!depuisPortefeuille && reseaux.length > 1 && (
            <ChoixReseau reseaux={reseaux} valeur={reseau?.code} surChoix={setCodeReseau} />
          )}
          <ChoixCompte libelle={t('recevoirSur')} compte={compte} surChoix={choisirCompte} />
          <Bandeau>{t('vendre.nomDuCompte')}</Bandeau>
        </Carte>
        <Recapitulatif
          titre={t('recapitulatif')}
          lignes={[
            { libelle: t('cours'), valeur: textes.cours },
            { libelle: t('vousVendez'), valeur: montant.valeur && formaterAvecUnite(montant.valeur, symbole, langue) },
            { libelle: t('fraisService', { pourcentage: textes.pourcentage ?? '' }), valeur: textes.frais },
            { libelle: t('vousRecevez'), valeur: textes.recu, forte: true },
          ]}
        >
          {autreErreur && <Bandeau ton="erreur">{messageErreur(autreErreur)}</Bandeau>}
          <Bouton
            chargement={creation.isPending || creation.isSuccess}
            disabled={!cotation || !compte || depasse || (depuisPortefeuille && solde === undefined)}
            onClick={vendre}
          >
            {depuisPortefeuille ? t('vendre.confirmer') : t('continuer')}
          </Bouton>
        </Recapitulatif>
      </DeuxColonnes>
    </PageParcours>
  );
}

const SOURCES = [
  { valeur: 'portefeuille', icone: WalletIcon },
  { valeur: 'externe', icone: ArrowSquareInIcon },
] as const;

function ChoixSource(props: { valeur: Source; surChoix: (source: Source) => void; symbole: string }) {
  const t = useTranslations('client.echange.vendre.source');
  return (
    <fieldset>
      <legend className="mb-2 text-label text-text-2">{t('libelle', { symbole: props.symbole })}</legend>
      <div className="grid gap-2.5 tablette:grid-cols-2">
        {SOURCES.map(({ valeur, icone: Icone }) => (
          <label
            key={valeur}
            className={clsx(
              'flex min-h-16 cursor-pointer items-center gap-3 rounded-md border px-3.5 py-2.5 transition',
              'has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2',
            )}
          >
            <Icone className="size-5.5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-body-small font-semibold">{t(`${valeur}.titre`)}</span>
              <span className="block text-caption font-normal text-text-2">{t(`${valeur}.texte`)}</span>
            </span>
            <input
              type="radio"
              name="source"
              checked={props.valeur === valeur}
              onChange={() => props.surChoix(valeur)}
              className="size-5 shrink-0 appearance-none rounded-full border-2 border-text-3 transition checked:border-6 checked:border-primary"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
