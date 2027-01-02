'use client';

import { ArrowSquareOutIcon } from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AccesPermission } from '@/components/admin/AccesPermission';
import { Attente } from '@/components/admin/Attente';
import { EnTeteAdmin } from '@/components/admin/EnTeteAdmin';
import { ImagePiece } from '@/components/admin/ImagePiece';
import { LienRetour } from '@/components/admin/LienRetour';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { Bandeau } from '@/components/ui/Bandeau';
import { Carte } from '@/components/ui/Carte';
import { SqueletteLignes, SuiviEtapes } from '@/components/ui/Etats';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { usePermissions } from '@/hooks/useDonnees';
import { useOrdre, usePreuve, useResumeOrdres } from '@/hooks/useSuivi';
import { Link } from '@/i18n/navigation';
import type { Ordre } from '@/lib/api/services';
import { abregerAdresse, formaterMontant, insecable } from '@/lib/format';
import { CarteClient, Code, nommer, useCrypto, useDateHeure, useFormaterNumero, useLibelleFrais } from './elements';
import { listerEtapesOrdre, type EtapeOrdre as Etape } from './etapesOrdre';
import { EtapeOrdre, lienOrdre } from './FileValidation';
import { TraitementOrdre } from './TraitementOrdre';

export function DetailOrdre({ reference }: { reference: string }) {
  const t = useTranslations('admin.operations');
  const { data, error, refetch } = useOrdre(reference);
  return (
    <>
      <EnTeteAdmin titre={t('ordres.titre', { reference })} recherche="/admin/operations/file-de-validation" />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <AccesPermission permission="ordres.voir" modification="ordres.valider">
          <LienRetour href="/admin/operations/file-de-validation">{t('ordres.retour')}</LienRetour>
          {data ? (
            <Contenu ordre={data} />
          ) : (
            <Carte>
              {error ? <ErreurChargement erreur={error} surNouvelEssai={refetch} /> : <SqueletteLignes nombre={6} />}
            </Carte>
          )}
        </AccesPermission>
      </main>
    </>
  );
}

function Contenu({ ordre }: { ordre: Ordre }) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 tablette:gap-5 bureau:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
      <Carte className="flex min-w-0 flex-col gap-5">
        <EnTete ordre={ordre} />
        {ordre.motifEchec && (
          <Bandeau ton="erreur">
            <span className="break-words">{ordre.motifEchec}</span>
          </Bandeau>
        )}
        <Doublons ordre={ordre} />
        {ordre.type === 'achat' ? <ResumeAchat ordre={ordre} /> : <ResumeVente ordre={ordre} />}
        <Preuve ordre={ordre} />
        {/* Une nouvelle clé remet la saisie à zéro quand l'ordre change de responsable. */}
        <TraitementOrdre key={ordre.assigneA?.idMembre ?? 'libre'} ordre={ordre} />
      </Carte>
      <div className="flex min-w-0 flex-col gap-4 tablette:gap-5">
        <CarteClient client={ordre.client} synthese={ordre.synthese} />
        <Carte>
          <Historique ordre={ordre} />
        </Carte>
      </div>
    </div>
  );
}

function EnTete({ ordre }: { ordre: Ordre }) {
  const t = useTranslations('admin.operations.ordres');
  const crypto = useCrypto();
  const dater = useDateHeure();
  const { data: resume } = useResumeOrdres();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-caption font-normal text-text-3">
          {t('creation', { reference: ordre.reference, date: dater(ordre.dateCreation) })}
        </p>
        <h2 className="text-h2">
          {t(`description.${ordre.type}`, { montant: crypto(ordre.montantCrypto, ordre.symbole) })}
        </h2>
      </div>
      <div className="flex flex-wrap gap-2">
        <EtapeOrdre ordre={ordre} />
        {ordre.dateArrivee && !ordre.dateFin && (
          <Attente depuis={ordre.dateArrivee} cibleMinutes={resume?.delaiCibleMinutes} />
        )}
      </div>
    </div>
  );
}

/** Le même paiement déclaré deux fois : une seule des opérations peut être validée. */
function Doublons({ ordre: { doublons } }: { ordre: Ordre }) {
  const t = useTranslations('admin.operations.ordres');
  if (doublons.length === 0) return null;
  return (
    <Bandeau ton="erreur">
      {t('doublons')}{' '}
      {doublons.map((reference, i) => (
        <span key={reference}>
          {i > 0 && ', '}
          <Link href={lienOrdre(reference)} className="font-semibold underline">
            {reference}
          </Link>
        </span>
      ))}
    </Bandeau>
  );
}

const Deux = ({ gauche, droite }: { gauche: ReactNode; droite: ReactNode }) => (
  <div className="grid grid-cols-1 gap-x-6 tablette:grid-cols-2">
    <dl>{gauche}</dl>
    <dl>{droite}</dl>
  </div>
);

function LienTransaction({ txid, lien }: { txid: string; lien: string | null }) {
  const t = useTranslations('admin.operations');
  if (!lien) return <Code>{abregerAdresse(txid)}</Code>;
  return (
    <a
      href={lien}
      target="_blank"
      rel="noreferrer"
      title={txid}
      className="inline-flex min-h-8 items-center gap-1.5 text-primary-text"
    >
      <Code>{abregerAdresse(txid)}</Code>
      <ArrowSquareOutIcon className="size-4" aria-hidden />
      <span className="sr-only">{t('nouvelOnglet')}</span>
    </a>
  );
}

function ResumeAchat({ ordre }: { ordre: Ordre }) {
  const t = useTranslations('admin.operations');
  const langue = useLocale();
  const crypto = useCrypto();
  const libelleFrais = useLibelleFrais();
  const { symbole, coursApplique, montantFrais, uniteFrais, montantTotal, codeDevise, operateur, reseau, txid } = ordre;
  const devise = codeDevise ?? '';
  const portefeuille = ordre.viaPortefeuille && t('portefeuille');
  return (
    <Deux
      gauche={
        <>
          <LigneDetail libelle={t('client.titre')}>{nommer(ordre.client)}</LigneDetail>
          <LigneDetail libelle={t('ordres.montantARecevoir')}>
            {formaterMontant(montantTotal, devise, langue)}
          </LigneDetail>
          <LigneDetail libelle={libelleFrais(ordre)}>{crypto(montantFrais, uniteFrais)}</LigneDetail>
          {coursApplique && (
            <LigneDetail libelle={t('ordres.cours')}>
              1&nbsp;{symbole} = {formaterMontant(coursApplique, 'USD', langue)}
            </LigneDetail>
          )}
        </>
      }
      droite={
        <>
          <LigneDetail libelle={t('ordres.colonnes.moyen')}>{operateur?.nom}</LigneDetail>
          <LigneDetail libelle={t('ordres.cryptoAEnvoyer')}>{crypto(ordre.montantCrypto, symbole)}</LigneDetail>
          <LigneDetail libelle={t('reseau')}>{portefeuille || reseau?.nom}</LigneDetail>
          {ordre.adresse && (
            <LigneDetail libelle={t('adresse')}>
              <Code>{abregerAdresse(ordre.adresse)}</Code>
            </LigneDetail>
          )}
          {txid && (
            <LigneDetail libelle={t('transaction')}>
              <LienTransaction txid={txid} lien={ordre.lienExplorateur} />
            </LigneDetail>
          )}
        </>
      }
    />
  );
}

function ResumeVente({ ordre }: { ordre: Ordre }) {
  const t = useTranslations('admin.operations');
  const crypto = useCrypto();
  const libelleFrais = useLibelleFrais();
  const { symbole, txid, adresse, confirmations, confirmationsRequises, viaPortefeuille, cryptosRecues } = ordre;
  return (
    <dl className="rounded-lg bg-surface-2 px-4 py-1 tablette:px-5">
      {viaPortefeuille ? (
        <LigneDetail libelle={t('ordres.origine')}>{t('portefeuille')}</LigneDetail>
      ) : (
        <LigneDetail libelle={t('transaction')}>
          {txid ? <LienTransaction txid={txid} lien={ordre.lienExplorateur} /> : t('ordres.nonDeclare')}
        </LigneDetail>
      )}
      <LigneDetail libelle={t(cryptosRecues ? 'ordres.montantRecu' : 'ordres.montantAttendu')}>
        {crypto(ordre.montantTotal, symbole)}
      </LigneDetail>
      <LigneDetail libelle={libelleFrais(ordre)}>{crypto(ordre.montantFrais, ordre.uniteFrais)}</LigneDetail>
      {confirmations !== null && confirmationsRequises !== null && (
        <LigneDetail libelle={t('ordres.confirmations')}>
          {t('ordres.confirmationsSur', { nombre: confirmations, requises: confirmationsRequises })}
        </LigneDetail>
      )}
      {adresse && (
        <LigneDetail libelle={t('adresse')}>
          <Code>{abregerAdresse(adresse)}</Code>
        </LigneDetail>
      )}
    </dl>
  );
}

/** Ce que le client a déclaré, ou la preuve du paiement fait au client une fois la vente terminée. */
function Preuve({ ordre }: { ordre: Ordre }) {
  const t = useTranslations('admin.operations.ordres');
  const dater = useDateHeure();
  const formaterNumero = useFormaterNumero();
  const { agir } = usePermissions();
  const { type, reference, preuvePresente, dateDeclaration, idTransaction, numero, numeroMasque, titulaire } = ordre;
  const estVisible = preuvePresente && agir('ordres.valider');
  const image = usePreuve(reference, estVisible);
  if (type === 'vente' && !ordre.dateFin) return null;
  const titre = t(type === 'achat' ? 'preuve' : 'paiementFait');
  const numeroAffiche = numero ? formaterNumero(numero) : numeroMasque && insecable(numeroMasque);
  return (
    <section className="rounded-lg bg-surface-2 p-4 tablette:px-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-label text-text-2">{titre}</h3>
        {dateDeclaration && (
          <p className="text-caption font-normal text-text-2">{t('envoyeeLe', { date: dater(dateDeclaration) })}</p>
        )}
      </div>
      <div className="grid grid-cols-1 items-start gap-5 tablette:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        {estVisible ? (
          <ImagePiece nom={titre} image={image} fond="bg-surface-3" />
        ) : (
          <p className="grid h-full min-h-24 place-items-center rounded-lg border-2 border-dashed p-4 text-center text-caption text-text-2">
            {t(preuvePresente ? 'preuveReservee' : 'sansPreuve')}
          </p>
        )}
        <dl>
          <LigneDetail libelle={t('idTransaction')}>{idTransaction ?? t('nonDeclare')}</LigneDetail>
          <LigneDetail libelle={t(type === 'achat' ? 'numeroPayeur' : 'numeroPaye')}>
            {numeroAffiche ?? t('nonDeclare')}
          </LigneDetail>
          {titulaire && <LigneDetail libelle={t('titulaire')}>{titulaire}</LigneDetail>}
          {ordre.numeroMarchand && (
            <LigneDetail libelle={t('compteMarchand')}>{formaterNumero(ordre.numeroMarchand)}</LigneDetail>
          )}
        </dl>
      </div>
    </section>
  );
}

function Historique({ ordre }: { ordre: Ordre }) {
  const t = useTranslations('admin.operations.ordres.historique');
  const statuts = useTranslations('statuts');
  const dater = useDateHeure();
  const { type, symbole, viaPortefeuille, preuvePresente } = ordre;

  const titrer = ({ cle, membre }: Etape) => {
    if (cle === 'assigne') return t('assigne', { nom: membre ?? '' });
    if (cle === 'precision') return t('precision');
    if (cle === 'initie') return t(`creation.${type}`);
    if (cle === 'validation') return t(`validation.${type}`);
    if (cle === 'fin' || cle === 'termine' || cle === 'confirme') {
      return type === 'vente' ? t('paiementEnvoye') : t(viaPortefeuille ? 'credites' : 'envoyes', { symbole });
    }
    if (cle === 'paiementDeclare' && type === 'vente') return t('cryptosDeclarees', { symbole });
    if (cle === 'echoue') return t('rejete');
    return statuts(cle);
  };
  const preciser = ({ cle, date, auteur, membre, commentaire }: Etape) => {
    const complement =
      cle === 'paiementDeclare' && preuvePresente && type === 'achat'
        ? t('preuveJointe')
        : cle === 'assigne'
          ? null
          : membre
            ? t('par', { nom: membre })
            : auteur === 'client'
              ? t('parClient')
              : null;
    const ligne = [date && dater(date), complement].filter(Boolean).join(' · ');
    return [ligne, commentaire].filter(Boolean).join(' : ') || undefined;
  };
  return (
    <>
      <h2 className="mb-3 text-h3">{t('titre')}</h2>
      <SuiviEtapes
        etapes={listerEtapesOrdre(ordre).map((etape) => ({
          titre: titrer(etape),
          detail: preciser(etape),
          etat: etape.etat,
        }))}
      />
    </>
  );
}
