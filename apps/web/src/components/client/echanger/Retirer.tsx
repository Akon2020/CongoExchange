'use client';

import { IdentificationCardIcon } from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { CodeRetrait } from '@/components/client/operations/CodeRetrait';
import { lienOperation } from '@/components/client/operations/textes';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, LienBouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Feuille } from '@/components/ui/Feuille';
import { useCompte, useParametresPublics } from '@/hooks/useDonnees';
import { useCotation, useCreationOperation } from '@/hooks/useEchange';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useRouter } from '@/i18n/navigation';
import type { DetailOperation } from '@/lib/api/services';
import { ressembleAdresse } from '@/lib/adresses';
import { estSuperieur, formaterAvecUnite, formaterDecimal } from '@/lib/format';
import { AttenteCryptos } from './AttenteCryptos';
import { ChampAdresse, ChoixReseau, reseauxOuverts } from './ChampAdresse';
import { ChampMontant, ChoixCrypto, lireMontant } from './ChampMontant';
import { attendu, champRefuse, concerneMontant, useErreurMontant, useTextesCotation } from './cotation';
import { Actions, DeuxColonnes, PageParcours, Recapitulatif, Resultat } from './elements';
import { useChoixCrypto } from './useChoixCrypto';

export function Retirer() {
  const t = useTranslations('client.echange');
  const { data: parametres } = useParametresPublics();
  const { data: compte } = useCompte();
  const choix = useChoixCrypto((crypto) => crypto.retraitActif && reseauxOuverts(crypto).length > 0);
  const symbole = choix.crypto?.symbole;
  const titre = symbole ? t('retirer.titre', { symbole }) : t('retirer.titreSeul');
  if (parametres?.['retraits.identiteObligatoire'] === true && compte?.niveauVerification === 0) {
    return (
      <PageParcours titre={titre} retour="/portefeuille">
        <IdentiteRequise />
      </PageParcours>
    );
  }
  return (
    <PageParcours titre={titre} retour="/portefeuille">
      {symbole && compte && parametres ? (
        <Formulaire choix={choix} parametres={parametres} />
      ) : (
        <AttenteCryptos choix={symbole ? { ...choix, chargee: false } : choix} />
      )}
    </PageParcours>
  );
}

function IdentiteRequise() {
  const t = useTranslations('client.echange.retirer.identite');
  return (
    <Carte className="mx-auto max-w-3xl">
      <Resultat icone={IdentificationCardIcon} ton="attention" titre={t('titre')} texte={t('texte')}>
        <Actions>
          <LienBouton href="/profil/identite">{t('verifier')}</LienBouton>
          <LienBouton href="/portefeuille" variante="contour">
            {t('plusTard')}
          </LienBouton>
        </Actions>
      </Resultat>
    </Carte>
  );
}

interface Props {
  choix: ReturnType<typeof useChoixCrypto>;
  parametres: Record<string, unknown>;
}

function Formulaire({ choix, parametres }: Props) {
  const t = useTranslations('client.echange');
  const langue = useLocale();
  const routeur = useRouter();
  const messageErreur = useMessageErreur();
  const ecrire = useTextesCotation();
  const erreurMontant = useErreurMontant();
  const [codeReseau, setCodeReseau] = useState<string>();
  const [adresse, setAdresse] = useState('');
  const [saisie, setSaisie] = useState('');
  const [aConfirmer, setAConfirmer] = useState<DetailOperation>();

  const { crypto, solde } = choix;
  const symbole = crypto?.symbole ?? '';
  const reseaux = reseauxOuverts(crypto);
  const reseau = reseaux.find(({ code }) => code === codeReseau) ?? reseaux[0];
  const montant = lireMontant(saisie, langue);
  const depasse = solde !== undefined && montant.valeur !== null && estSuperieur(montant.valeur, solde);
  const cote = useCotation(
    reseau && montant.valeur ? { type: 'retrait', symbole, montant: montant.valeur, reseau: reseau.code } : null,
  );
  const voir = ({ reference }: DetailOperation) => routeur.push(lienOperation(reference));
  const creation = useCreationOperation((operation) => {
    if (operation.statut === 'initie') setAConfirmer(operation);
    else voir(operation);
  });
  /** Retrait annulé : le formulaire peut en créer un autre. */
  const reprendre = () => {
    setAConfirmer(undefined);
    creation.reset();
  };
  const { cotation } = cote;
  const textes = ecrire(cotation);
  const estAdresseRefusee = champRefuse(creation.error, 'adresse');
  const autreErreur = [cote.erreur, creation.error].find((e) => e && !concerneMontant(e) && !champRefuse(e, 'adresse'));
  const { 'frais.retrait.minimum': minimum, 'retraits.delaiAnnonce': delai } = parametres;
  if (!reseau) return null;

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
  const pourcentage = textes.pourcentage ?? '';
  const libelleFrais =
    typeof minimum === 'string'
      ? t('retirer.frais', { pourcentage, minimum: `${formaterDecimal(minimum, langue)}\u00a0USDT` })
      : t('frais', { pourcentage });

  return (
    <>
      <DeuxColonnes>
        <Carte className="flex flex-col gap-4">
          <ChoixReseau reseaux={reseaux} valeur={reseau.code} surChoix={setCodeReseau} />
          <ChampAdresse
            libelle={t('retirer.adresse')}
            reseau={reseau.code}
            valeur={adresse}
            surSaisie={(nouvelle) => {
              setAdresse(nouvelle);
              creation.reset();
            }}
            erreur={estAdresseRefusee ? t('adresseInvalide', { reseau: reseau.code }) : undefined}
          />
          <ChampMontant
            libelle={t('montant')}
            saisie={saisie}
            surSaisie={setSaisie}
            unite={
              <ChoixCrypto libelle={t('crypto')} valeur={symbole} options={choix.options} surChoix={choix.choisir} />
            }
            maximum={solde}
            aide={solde && t('disponible', { montant: formaterAvecUnite(solde, symbole, langue) })}
            erreur={erreurMontant(montant, depasse, cote.erreur, creation.error)}
          />
          <Bandeau ton="attention">{t('retirer.attention')}</Bandeau>
        </Carte>
        <Recapitulatif
          titre={t('recapitulatif')}
          lignes={[
            { libelle: t('montant'), valeur: montant.valeur && formaterAvecUnite(montant.valeur, symbole, langue) },
            { libelle: libelleFrais, valeur: textes.frais },
            { libelle: t('vousRecevez'), valeur: textes.recu, forte: true },
            ...(typeof delai === 'string' ? [{ libelle: t('delai'), valeur: delai }] : []),
          ]}
        >
          {parametres['retraits.codeConfirmation'] === true && (
            <p className="text-caption font-normal text-text-2">{t('retirer.codeAVenir')}</p>
          )}
          {autreErreur && <Bandeau ton="erreur">{messageErreur(autreErreur)}</Bandeau>}
          <Bouton
            chargement={creation.isPending || creation.isSuccess}
            disabled={!cotation || depasse || solde === undefined || !ressembleAdresse(reseau.code, adresse)}
            onClick={retirer}
          >
            {t('continuer')}
          </Bouton>
        </Recapitulatif>
      </DeuxColonnes>
      {/* Fermée sans annuler, la demande se confirme encore depuis son suivi. */}
      <Feuille
        ouverte={aConfirmer !== undefined}
        surFermeture={() => aConfirmer && voir(aConfirmer)}
        titre={t('retirer.confirmer')}
      >
        {aConfirmer && <CodeRetrait operation={aConfirmer} surConfirmation={voir} surAnnulation={reprendre} />}
      </Feuille>
    </>
  );
}
