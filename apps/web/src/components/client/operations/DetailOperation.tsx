'use client';

import { ArrowSquareOutIcon, ChatCircleDotsIcon, CopyIcon, CheckIcon, WhatsappLogoIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { LienBouton } from '@/components/ui/Bouton';
import { Bandeau } from '@/components/ui/Bandeau';
import { Carte } from '@/components/ui/Carte';
import { SqueletteLignes, SuiviEtapes, type EtapeSuivi } from '@/components/ui/Etats';
import { EtiquetteStatut } from '@/components/ui/EtiquetteStatut';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { useOperation } from '@/hooks/useActifs';
import { useCopie } from '@/hooks/useCopie';
import { useParametresPublics } from '@/hooks/useDonnees';
import type { DetailOperation as Operation } from '@/lib/api/services';
import { abregerAdresse, formaterDecimal, formaterMontant, formaterPrix, formaterQuantite } from '@/lib/format';
import { classeMontant } from './LigneOperation';
import { estSansSuite, useDecrireOperation } from './textes';

export function DetailOperation({ reference }: { reference: string }) {
  const { data, error, refetch } = useOperation(reference);
  if (!data) {
    return (
      <Carte>
        {error ? <ErreurChargement erreur={error} surNouvelEssai={refetch} /> : <SqueletteLignes nombre={6} />}
      </Carte>
    );
  }
  return (
    <div className="grid items-start gap-4 bureau:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
      <Resume operation={data} />
      <div className="flex min-w-0 flex-col gap-4">
        <Suivi operation={data} />
        <Aide />
      </div>
    </div>
  );
}

function Resume({ operation }: { operation: Operation }) {
  const t = useTranslations('client.operations');
  const { titre, montant } = useDecrireOperation()(operation);
  return (
    <Carte>
      <div className="flex flex-col items-center gap-2 text-center">
        <LogoCrypto symbole={operation.symbole} reseau={operation.reseau?.code} grand />
        <h2 className="mt-1 text-body-small font-medium text-text-2">{titre}</h2>
        <p className={clsx('text-h1 tablette:text-display', classeMontant(operation))}>{montant}</p>
        <EtiquetteStatut statut={operation.statut} />
      </div>
      {operation.motifEchec && (
        <div className="mt-4">
          <Bandeau ton={operation.statut === 'echoue' ? 'erreur' : 'neutre'}>{operation.motifEchec}</Bandeau>
        </div>
      )}
      <Lignes operation={operation} />
      <LienBouton
        href={`/assistance?operation=${operation.reference}`}
        variante="contour"
        className="mt-4 w-full"
      >
        <ChatCircleDotsIcon className="size-5" aria-hidden />
        {t('signaler')}
      </LienBouton>
    </Carte>
  );
}

function Lignes({ operation }: { operation: Operation }) {
  const t = useTranslations('client.operations.detail');
  const langue = useLocale();
  const format = useFormatter();
  const { type, symbole, tiers, numeroMasque, codeDevise, montantFiat, cible, tauxConversion, coursApplique } = operation;
  const { reseau, adresse, txid, confirmations, confirmationsRequises, message, uniteFrais } = operation;
  const quantite = (montant: string, unite: string) => `${formaterQuantite(montant, langue)}\u00a0${unite}`;
  const estFiat = type === 'achat' || type === 'vente';

  return (
    <dl className="mt-4">
      <LigneDetail libelle={t('reference')}>
        <Copiable valeur={operation.reference} libelle={t('copierReference')} />
      </LigneDetail>
      <LigneDetail libelle={t('date')}>
        {format.dateTime(new Date(operation.dateCreation), { dateStyle: 'long', timeStyle: 'short' })}
      </LigneDetail>
      {tiers && (
        <LigneDetail libelle={t(estFiat ? 'moyenPaiement' : 'destinataire')}>
          {[tiers, numeroMasque].filter(Boolean).join(' · ')}
        </LigneDetail>
      )}
      {message && <LigneDetail libelle={t('message')}>{message}</LigneDetail>}
      {estFiat && <LigneDetail libelle={t('quantite')}>{quantite(operation.montantCrypto, symbole)}</LigneDetail>}
      {type === 'achat' && codeDevise && (
        <LigneDetail libelle={t(estSansSuite(operation) ? 'montantAPayer' : 'montantPaye')}>
          {formaterMontant(operation.montantTotal, codeDevise, langue)}
        </LigneDetail>
      )}
      {type === 'vente' && codeDevise && montantFiat && (
        <LigneDetail libelle={t('montantRecu')}>{formaterMontant(montantFiat, codeDevise, langue)}</LigneDetail>
      )}
      {cible && <LigneDetail libelle={t('montantConverti')}>{quantite(operation.montantCrypto, symbole)}</LigneDetail>}
      <LigneDetail
        libelle={t('frais', { pourcentage: `${formaterDecimal(operation.pourcentageFrais, langue)}\u00a0%` })}
      >
        {quantite(operation.montantFrais, uniteFrais)}
      </LigneDetail>
      {coursApplique && (
        <LigneDetail libelle={t('cours')}>{`1 ${symbole} = ${formaterPrix(coursApplique, 'USD', langue)}`}</LigneDetail>
      )}
      {cible && tauxConversion && (
        <LigneDetail libelle={t('taux')}>{`1 ${symbole} = ${quantite(tauxConversion, cible.symbole)}`}</LigneDetail>
      )}
      {reseau && <LigneDetail libelle={t('reseau')}>{reseau.nom}</LigneDetail>}
      {adresse && (
        <LigneDetail libelle={t(type === 'depot' || type === 'vente' ? 'adresseDepot' : 'adresse')}>
          <Copiable valeur={adresse} affichage={abregerAdresse(adresse)} libelle={t('copierAdresse')} />
        </LigneDetail>
      )}
      {txid && (
        <LigneDetail libelle={t('transaction')}>
          {operation.lienExplorateur ? (
            <a
              href={operation.lienExplorateur}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-6 items-center gap-1.5 text-primary-text"
            >
              {abregerAdresse(txid)}
              <ArrowSquareOutIcon className="size-4" aria-hidden />
              <span className="sr-only">{t('nouvelOnglet')}</span>
            </a>
          ) : (
            <Copiable valeur={txid} affichage={abregerAdresse(txid)} libelle={t('copierTransaction')} />
          )}
        </LigneDetail>
      )}
      {confirmations !== null && confirmationsRequises !== null && (
        <LigneDetail libelle={t('confirmations')}>{`${confirmations} / ${confirmationsRequises}`}</LigneDetail>
      )}
    </dl>
  );
}

function Copiable({ valeur, affichage, libelle }: { valeur: string; affichage?: string; libelle: string }) {
  const t = useTranslations('commun');
  const { copie, copier } = useCopie();
  const Icone = copie ? CheckIcon : CopyIcon;
  return (
    <button
      type="button"
      onClick={() => void copier(valeur)}
      className="inline-flex min-h-6 items-center gap-2 font-semibold"
    >
      {affichage ?? valeur}
      <Icone className="size-4 text-primary-text" weight="bold" aria-hidden />
      <span className="sr-only" aria-live="polite">
        {copie ? t('copie') : libelle}
      </span>
    </button>
  );
}

const FINAUX: Operation['statut'][] = ['termine', 'confirme', 'echoue', 'annule'];

/** Étapes déjà passées, puis la dernière à venir tant que l'opération est en cours. */
function Suivi({ operation }: { operation: Operation }) {
  const t = useTranslations('client.operations');
  const statuts = useTranslations('statuts');
  const format = useFormatter();
  const { etapes, statut, type, symbole, cible } = operation;
  const estFinie = FINAUX.includes(statut);
  const suivi = etapes.map((etape, i): EtapeSuivi => {
    const estDerniere = i === etapes.length - 1;
    const date = format.dateTime(new Date(etape.date), {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      titre: etape.statut === 'initie' ? t('suivi.creee') : statuts(etape.statut),
      detail: estDerniere && !estFinie ? t('suivi.depuis', { date }) : date,
      etat: !estDerniere ? 'faite' : !estFinie ? 'enCours' : estSansSuite(operation) ? 'echec' : 'faite',
    };
  });
  if (!estFinie) suivi.push({ titre: t(`suivi.fin.${type}`, { symbole: cible?.symbole ?? symbole }), etat: 'aVenir' });
  return (
    <Carte>
      <h2 className="mb-3 text-h3">{t('suivi.titre')}</h2>
      <SuiviEtapes etapes={suivi} />
    </Carte>
  );
}

function Aide() {
  const t = useTranslations('client.operations.aide');
  const { data } = useParametresPublics();
  const numero = data?.['assistance.whatsapp'];
  const horaires = data?.['assistance.horaires'];
  // Sans numéro réglé dans le back-office, seul le lien « Signaler un problème » reste.
  if (typeof numero !== 'string' || !numero) return null;
  return (
    <Carte>
      <h2 className="text-h3">{t('titre')}</h2>
      <p className="mt-2 mb-4 text-body-small text-text-2">
        {typeof horaires === 'string' && horaires ? t('texteHoraires', { horaires }) : t('texte')}
      </p>
      <a
        href={`https://wa.me/${numero.replace(/\D/g, '')}`}
        target="_blank"
        rel="noreferrer"
        className="flex min-h-13.5 items-center justify-center gap-2.5 rounded-md bg-surface-2 px-6 text-button"
      >
        <WhatsappLogoIcon className="size-5" aria-hidden />
        {t('whatsapp')}
      </a>
    </Carte>
  );
}
