'use client';

import { WalletIcon } from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { ChoixCompte, useCompteChoisi } from '@/components/client/mobileMoney/ChoixCompte';
import { lienOperation } from '@/components/client/operations/textes';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, BoutonTexte } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { BoutonRadio, CaseACocher } from '@/components/ui/Controles';
import { Feuille } from '@/components/ui/Feuille';
import { useParametreNombre, useParametresPublics } from '@/hooks/useDonnees';
import { useCotation, useCreationOperation } from '@/hooks/useEchange';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useRouter } from '@/i18n/navigation';
import type { Crypto } from '@/lib/api/services';
import { ressembleAdresse } from '@/lib/adresses';
import { abregerAdresse, formaterAvecUnite, formaterDecimal, formaterQuantite, insecable } from '@/lib/format';
import { AttenteCryptos } from './AttenteCryptos';
import { ChampAdresse, ChoixReseau, reseauxOuverts } from './ChampAdresse';
import { ChampMontant, ChoixCrypto, DEVISE_ORDRES, lireMontant, MontantCalcule, UniteFixe } from './ChampMontant';
import { attendu, champRefuse, concerneMontant, useErreurMontant, useTextesCotation } from './cotation';
import {
  Actions,
  DeuxColonnes,
  Etapes,
  LienInverser,
  Lignes,
  OngletsSens,
  PageParcours,
  Recapitulatif,
} from './elements';
import { useChoixCrypto } from './useChoixCrypto';

const ETAPES = 3;

/** Adresse externe. Sans elle, les cryptos vont sur le portefeuille Congo Exchange. */
interface Externe {
  reseau: string;
  nomReseau: string;
  adresse: string;
}

export function Acheter() {
  const t = useTranslations('client.echange');
  const langue = useLocale();
  const routeur = useRouter();
  const messageErreur = useMessageErreur();
  const ecrire = useTextesCotation();
  const erreurMontant = useErreurMontant();
  const { data: parametres } = useParametresPublics();
  const delai = useParametreNombre('ordres.delaiPaiementMinutes');
  const choix = useChoixCrypto(({ achatActif }) => achatActif);
  const { compte, choisir: choisirCompte } = useCompteChoisi();
  const [saisie, setSaisie] = useState('');
  const [externe, setExterne] = useState<Externe>();
  const [changement, setChangement] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [adresseVerifiee, setAdresseVerifiee] = useState(false);

  const { crypto } = choix;
  const symbole = crypto?.symbole ?? '';
  const montant = lireMontant(saisie, langue);
  const cote = useCotation(crypto && montant.valeur ? { type: 'achat', symbole, montant: montant.valeur } : null);
  const creation = useCreationOperation(({ reference }) => routeur.push(lienOperation(reference)));
  const { cotation } = cote;
  const textes = ecrire(cotation);
  const erreur = erreurMontant(montant, false, cote.erreur, creation.error);
  const autreErreur = [cote.erreur, creation.error].find((e) => e && !concerneMontant(e));
  const minimum = parametres?.['limites.achat.minimum'];

  if (!crypto) {
    return (
      <PageParcours titre={t('acheter.titre')} retour="/tableau-de-bord">
        <AttenteCryptos choix={choix} />
      </PageParcours>
    );
  }

  const payer = () => {
    if (!cotation || !montant.valeur || !compte) return;
    creation.mutate({
      type: 'achat',
      corps: {
        symbole,
        montantFiat: montant.valeur,
        idCompteMobileMoney: compte.idCompteMobileMoney,
        ...(externe && { adresseReception: externe.adresse, reseau: externe.reseau }),
        attendu: attendu(cotation),
      },
    });
  };
  const alerte = autreErreur && (
    <Bandeau ton="erreur">
      {champRefuse(autreErreur, 'adresseReception') && externe
        ? t('adresseInvalide', { reseau: externe.reseau })
        : messageErreur(autreErreur)}
    </Bandeau>
  );
  const lignes = [
    { libelle: t('cours'), valeur: textes.cours },
    { libelle: t('montant'), valeur: montant.valeur && formaterAvecUnite(montant.valeur, DEVISE_ORDRES, langue) },
    { libelle: t('fraisService', { pourcentage: textes.pourcentage ?? '' }), valeur: textes.frais },
    ...(externe ? [{ libelle: t('reseau'), valeur: externe.nomReseau }] : []),
    { libelle: t('totalAPayer'), valeur: textes.total, forte: true },
    { libelle: t('vousRecevez'), valeur: textes.recu, forte: true },
  ];

  if (confirmation) {
    return (
      <PageParcours titre={t('acheter.titre')} retour="/tableau-de-bord">
        <Carte className="mx-auto flex max-w-2xl flex-col gap-5">
          <Etapes etape={2} total={ETAPES} nom={t('acheter.etapeConfirmation')} />
          <div className="text-center">
            <p className="text-body-small text-text-2">{t('vousRecevez')}</p>
            <p className="text-h1 tablette:text-display">{textes.recu ?? '…'}</p>
          </div>
          <Lignes
            lignes={[
              {
                libelle: t('moyenPaiement'),
                valeur: compte && `${compte.operateur.nom} · ${insecable(compte.numeroMasque)}`,
              },
              {
                libelle: t('adresseReception'),
                valeur: externe ? abregerAdresse(externe.adresse) : t('monPortefeuille'),
              },
              ...lignes.slice(0, -1),
            ]}
          />
          {externe && (
            <CaseACocher checked={adresseVerifiee} onChange={({ target }) => setAdresseVerifiee(target.checked)}>
              {t('acheter.adresseVerifiee')}
            </CaseACocher>
          )}
          {erreur && <Bandeau ton="erreur">{erreur}</Bandeau>}
          {alerte}
          <Actions>
            <Bouton
              chargement={creation.isPending || creation.isSuccess}
              disabled={!cotation || (externe !== undefined && !adresseVerifiee)}
              onClick={payer}
            >
              {t('acheter.confirmer')}
            </Bouton>
            <Bouton
              variante="contour"
              disabled={creation.isPending || creation.isSuccess}
              onClick={() => setConfirmation(false)}
            >
              {t('modifier')}
            </Bouton>
          </Actions>
        </Carte>
      </PageParcours>
    );
  }

  return (
    <PageParcours titre={t('acheter.titre')} retour="/tableau-de-bord">
      <DeuxColonnes>
        <Carte className="flex flex-col gap-4">
          <Etapes etape={1} total={ETAPES} nom={t('acheter.etapeMontant')} />
          <OngletsSens actif="acheter" symbole={symbole} />
          <ChampMontant
            libelle={t('vousPayez')}
            saisie={saisie}
            surSaisie={setSaisie}
            unite={<UniteFixe unite={DEVISE_ORDRES} />}
            aide={
              typeof minimum === 'string'
                ? t('minimum', { montant: `${formaterDecimal(minimum, langue)}\u00a0${DEVISE_ORDRES}` })
                : undefined
            }
            erreur={erreur}
          />
          <LienInverser libelle={t('passerVente')} href={`/vendre?crypto=${symbole}`} />
          <MontantCalcule
            libelle={t('vousRecevez')}
            unite={
              <ChoixCrypto
                libelle={t('crypto')}
                valeur={symbole}
                options={choix.options}
                surChoix={(nouvelle) => {
                  choix.choisir(nouvelle);
                  setExterne(undefined);
                }}
              />
            }
            valeur={cotation && formaterQuantite(cotation.montantRecu, langue)}
          />
          <ChoixCompte libelle={t('moyenPaiement')} compte={compte} surChoix={choisirCompte} />
          <div>
            <p className="mb-2 text-label text-text-2">{t('adresseReception')}</p>
            <div className="flex min-h-14 items-center gap-3 rounded-md bg-surface-2 pr-2 pl-4">
              <WalletIcon className="size-5 shrink-0 text-text-2" aria-hidden />
              <p className="min-w-0 flex-1 truncate text-body">
                {externe ? `${abregerAdresse(externe.adresse)} · ${externe.nomReseau}` : t('monPortefeuille')}
              </p>
              {reseauxOuverts(crypto).length > 0 && (
                <BoutonTexte onClick={() => setChangement(true)}>{t('changer')}</BoutonTexte>
              )}
            </div>
          </div>
        </Carte>
        <Recapitulatif titre={t('recapitulatif')} lignes={lignes}>
          {delai !== undefined && <Bandeau>{t('acheter.coursBloque', { minutes: delai })}</Bandeau>}
          {alerte}
          <Bouton disabled={!cotation || !compte} onClick={() => setConfirmation(true)}>
            {t('continuer')}
          </Bouton>
        </Recapitulatif>
      </DeuxColonnes>
      <Feuille ouverte={changement} surFermeture={() => setChangement(false)} titre={t('adresseReception')}>
        {changement && (
          <ChoixReception
            crypto={crypto}
            externe={externe}
            surChoix={(nouvelle) => {
              setExterne(nouvelle);
              setAdresseVerifiee(false);
              creation.reset();
              setChangement(false);
            }}
          />
        )}
      </Feuille>
    </PageParcours>
  );
}

interface PropsReception {
  crypto: Crypto;
  externe?: Externe;
  surChoix: (externe: Externe | undefined) => void;
}

function ChoixReception({ crypto, externe, surChoix }: PropsReception) {
  const t = useTranslations('client.echange');
  const reseaux = reseauxOuverts(crypto);
  const [versAdresse, setVersAdresse] = useState(externe !== undefined);
  const [code, setCode] = useState(externe?.reseau);
  const [adresse, setAdresse] = useState(externe?.adresse ?? '');
  const reseau = reseaux.find((r) => r.code === code) ?? reseaux[0];
  if (!reseau) return null;
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(evenement) => {
        evenement.preventDefault();
        surChoix(versAdresse ? { reseau: reseau.code, nomReseau: reseau.nom, adresse } : undefined);
      }}
    >
      <fieldset>
        <legend className="sr-only">{t('adresseReception')}</legend>
        <BoutonRadio name="reception" checked={!versAdresse} onChange={() => setVersAdresse(false)}>
          {t('monPortefeuille')}
        </BoutonRadio>
        <BoutonRadio name="reception" checked={versAdresse} onChange={() => setVersAdresse(true)}>
          {t('autreAdresse')}
        </BoutonRadio>
      </fieldset>
      {versAdresse && (
        <>
          <ChoixReseau reseaux={reseaux} valeur={reseau.code} surChoix={setCode} />
          <ChampAdresse
            libelle={t('adresseDe', { symbole: crypto.symbole, reseau: reseau.code })}
            reseau={reseau.code}
            valeur={adresse}
            surSaisie={setAdresse}
          />
          <Bandeau ton="attention">{t('reseauUnique', { reseau: reseau.nom })}</Bandeau>
        </>
      )}
      <Bouton type="submit" disabled={versAdresse && !ressembleAdresse(reseau.code, adresse)}>
        {t('utiliser')}
      </Bouton>
    </form>
  );
}
