'use client';

import { HourglassMediumIcon, PaperPlaneTiltIcon, UserIcon } from '@phosphor-icons/react/ssr';
import { useMutation } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { lienOperation } from '@/components/client/operations/textes';
import { Avatar } from '@/components/ui/Avatar';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, LienBouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Champ } from '@/components/ui/Champ';
import { useCotation, useCreationOperation, useDestinatairesRecents } from '@/hooks/useEchange';
import { useMessageErreur } from '@/hooks/useErreurs';
import { api, lire } from '@/lib/api/navigateur';
import type { Destinataire, DetailOperation } from '@/lib/api/services';
import { estSuperieur, formaterAvecUnite, formaterDecimal } from '@/lib/format';
import { AttenteCryptos } from './AttenteCryptos';
import { ChampMontant, ChoixCrypto, lireMontant } from './ChampMontant';
import { attendu, champRefuse, concerneMontant, useErreurMontant, useTextesCotation } from './cotation';
import { Actions, DeuxColonnes, Lignes, PageParcours, Recapitulatif, Resultat } from './elements';
import { useChoixCrypto } from './useChoixCrypto';

const EMAIL = /^\S+@\S+\.\S+$/;

export function Envoyer() {
  const t = useTranslations('client.echange');
  const langue = useLocale();
  const messageErreur = useMessageErreur();
  const ecrire = useTextesCotation();
  const erreurMontant = useErreurMontant();
  // Tout solde peut être envoyé à un autre client, même celui d'une crypto fermée à l'achat.
  const choix = useChoixCrypto(() => true);
  const { data: recents } = useDestinatairesRecents();
  const [email, setEmail] = useState('');
  const [trouve, setTrouve] = useState<Destinataire>();
  const [saisie, setSaisie] = useState('');
  const [message, setMessage] = useState('');
  const [terminee, setTerminee] = useState<{ operation: DetailOperation; destinataire: Destinataire }>();

  const { crypto, solde } = choix;
  const symbole = crypto?.symbole ?? '';
  const possedees = choix.options.filter((option) => (choix.disponible(option.symbole) ?? '0') !== '0');
  const montant = lireMontant(saisie, langue);
  const cote = useCotation(crypto && montant.valeur ? { type: 'envoi', symbole, montant: montant.valeur } : null);
  const { cotation } = cote;
  const textes = ecrire(cotation);
  const depasse =
    solde !== undefined && montant.valeur !== null && estSuperieur(cotation?.montantTotal ?? montant.valeur, solde);

  const recherche = useMutation({
    mutationFn: (adresse: string) =>
      lire(api.client.POST('/v1/operations/destinataires', { body: { email: adresse } })),
    onSuccess: setTrouve,
  });
  const creation = useCreationOperation((operation) => {
    if (trouve) setTerminee({ operation, destinataire: trouve });
  });
  const chercher = () => {
    const adresse = email.trim();
    if (EMAIL.test(adresse) && !trouve && !recherche.isPending && recherche.variables !== adresse)
      recherche.mutate(adresse);
  };
  const changerEmail = (adresse: string) => {
    setEmail(adresse);
    setTrouve(undefined);
    recherche.reset();
    creation.reset();
  };
  const erreurEmail = recherche.error
    ? champRefuse(recherche.error, 'email')
      ? t('envoyer.aSoi')
      : messageErreur(recherche.error)
    : undefined;
  const autreErreur = [cote.erreur, creation.error].find((e) => e && !concerneMontant(e));

  if (terminee) {
    return (
      <PageParcours titre={t('envoyer.titre')} retour="/portefeuille">
        <EnvoiTermine {...terminee} />
      </PageParcours>
    );
  }
  if (!crypto) {
    return (
      <PageParcours titre={t('envoyer.titre')} retour="/portefeuille">
        <AttenteCryptos choix={choix} />
      </PageParcours>
    );
  }

  const envoyer = () => {
    if (!cotation || !montant.valeur || !trouve) return;
    creation.mutate({
      type: 'envoi',
      corps: {
        symbole,
        montantCrypto: montant.valeur,
        email: trouve.email,
        message: message.trim() || undefined,
        attendu: attendu(cotation),
      },
    });
  };

  return (
    <PageParcours titre={t('envoyer.titre')} retour="/portefeuille">
      <DeuxColonnes>
        <Carte className="flex flex-col gap-4">
          <Champ
            type="email"
            inputMode="email"
            autoComplete="off"
            libelle={t('envoyer.destinataire')}
            icone={UserIcon}
            placeholder={t('envoyer.emailExemple')}
            value={email}
            maxLength={190}
            onChange={({ target }) => changerEmail(target.value)}
            onBlur={chercher}
            onKeyDown={({ key }) => key === 'Enter' && chercher()}
            valide={trouve !== undefined}
            aide={
              trouve
                ? t(trouve.estVerifie ? 'envoyer.compteVerifie' : 'envoyer.compteTrouve', { nom: trouve.nom })
                : recherche.isPending
                  ? t('envoyer.recherche')
                  : undefined
            }
            erreur={erreurEmail}
          />
          <ChampMontant
            libelle={t('montant')}
            saisie={saisie}
            surSaisie={setSaisie}
            unite={
              <ChoixCrypto
                libelle={t('crypto')}
                valeur={symbole}
                options={possedees.includes(crypto) ? possedees : [crypto, ...possedees]}
                surChoix={choix.choisir}
              />
            }
            aide={solde && t('disponible', { montant: formaterAvecUnite(solde, symbole, langue) })}
            erreur={erreurMontant(montant, depasse, cote.erreur, creation.error)}
          />
          <Champ
            libelle={t('envoyer.message')}
            placeholder={t('envoyer.messageExemple')}
            value={message}
            maxLength={140}
            onChange={({ target }) => setMessage(target.value)}
          />
          {recents && recents.length > 0 && (
            <div>
              <h2 className="mb-2 text-label text-text-2">{t('envoyer.recents')}</h2>
              <ul className="flex flex-wrap gap-4">
                {recents.map((recent) => (
                  <li key={recent.email}>
                    <button
                      type="button"
                      onClick={() => {
                        changerEmail(recent.email);
                        setTrouve(recent);
                      }}
                      className="flex min-w-14 flex-col items-center gap-1.5 text-caption"
                    >
                      <Avatar nom={recent.nom.replace('.', '')} neutre className="size-12!" />
                      {recent.nom}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Carte>
        <Recapitulatif
          titre={t('recapitulatif')}
          lignes={[
            { libelle: t('montant'), valeur: montant.valeur && formaterAvecUnite(montant.valeur, symbole, langue) },
            { libelle: t('frais', { pourcentage: textes.pourcentage ?? '' }), valeur: textes.frais },
            { libelle: t('totalDebite'), valeur: textes.total, forte: true },
          ]}
        >
          <Bandeau>{t('envoyer.definitif')}</Bandeau>
          {autreErreur && <Bandeau ton="erreur">{messageErreur(autreErreur)}</Bandeau>}
          <Bouton
            chargement={creation.isPending}
            disabled={!cotation || !trouve || depasse || solde === undefined}
            onClick={envoyer}
          >
            {t('envoyer.confirmer')}
          </Bouton>
        </Recapitulatif>
      </DeuxColonnes>
    </PageParcours>
  );
}

function EnvoiTermine({ operation, destinataire }: { operation: DetailOperation; destinataire: Destinataire }) {
  const t = useTranslations('client.echange');
  const langue = useLocale();
  const ecrire = (valeur: string) => formaterAvecUnite(valeur, operation.symbole, langue);
  const estControle = operation.statut === 'enVerification';
  const montant = ecrire(operation.montantCrypto);
  return (
    <Carte className="mx-auto max-w-3xl">
      <Resultat
        icone={estControle ? HourglassMediumIcon : PaperPlaneTiltIcon}
        ton={estControle ? 'information' : 'succes'}
        titre={t(estControle ? 'envoyer.controle' : 'envoyer.termine')}
        texte={t(estControle ? 'envoyer.controleTexte' : 'envoyer.termineTexte', { nom: destinataire.nom, montant })}
      >
        <Lignes
          lignes={[
            { libelle: t('envoyer.destinataire'), valeur: `${destinataire.nom} · ${destinataire.email}` },
            { libelle: t('envoyer.montantEnvoye'), valeur: montant, forte: true },
            {
              libelle: t('frais', { pourcentage: `${formaterDecimal(operation.pourcentageFrais, langue)}\u00a0%` }),
              valeur: ecrire(operation.montantFrais),
            },
            { libelle: t('totalDebite'), valeur: ecrire(operation.montantTotal) },
            { libelle: t('reference'), valeur: operation.reference },
          ]}
        />
        <div className="mt-6">
          <Actions>
            <LienBouton href={lienOperation(operation.reference)} variante="secondaire">
              {t('voirDetail')}
            </LienBouton>
            <LienBouton href="/portefeuille">{t('termine')}</LienBouton>
          </Actions>
        </div>
      </Resultat>
    </Carte>
  );
}
