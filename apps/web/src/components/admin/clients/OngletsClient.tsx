'use client';

import { ClockCounterClockwiseIcon, IdentificationCardIcon, SignInIcon, WalletIcon } from '@phosphor-icons/react/ssr';
import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { classeMontant } from '@/components/client/operations/LigneOperation';
import { useDecrireOperation } from '@/components/client/operations/textes';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { SuiteListe } from '@/components/commun/SuiteListe';
import { lienVerification } from '@/components/admin/kyc/FileVerifications';
import { lienOrdre } from '@/components/admin/operations/FileValidation';
import { EtatVide, SqueletteLignes } from '@/components/ui/Etats';
import { Etiquette, type TonEtiquette } from '@/components/ui/Etiquette';
import { EtiquetteStatut } from '@/components/ui/EtiquetteStatut';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { useConnexionsClient, useOperationsClient, useVerifications } from '@/hooks/useClients';
import { usePermissions } from '@/hooks/useDonnees';
import { Link } from '@/i18n/navigation';
import type { FicheClient, LigneVerification, Operation } from '@/lib/api/services';
import { formaterQuantite } from '@/lib/format';
import { EtiquetteIdentite } from './ListeClients';

interface PropsListe<Element> {
  liste: UseInfiniteQueryResult<{ pages: { donnees: Element[] }[] }>;
  vide: ReactNode;
  children: (elements: Element[]) => ReactNode;
}

function Liste<Element>({ liste, vide, children }: PropsListe<Element>) {
  if (liste.isPending) return <SqueletteLignes />;
  if (!liste.data) return <ErreurChargement erreur={liste.error} surNouvelEssai={liste.refetch} />;
  const elements = liste.data.pages.flatMap(({ donnees }) => donnees);
  if (elements.length === 0) return vide;
  return (
    <>
      {children(elements)}
      <SuiteListe liste={liste} />
    </>
  );
}

const ENTETE = 'border-b border-divider text-overline text-text-3 uppercase';
const LIGNE = 'border-b border-divider last:border-b-0';

export function OperationsClient({ idUtilisateur }: { idUtilisateur: string }) {
  const t = useTranslations('admin.clients.operations');
  const liste = useOperationsClient(idUtilisateur);
  return (
    <Liste
      liste={liste}
      vide={<EtatVide icone={ClockCounterClockwiseIcon} titre={t('vide')} texte={t('videTexte')} />}
    >
      {(operations) => <TableauOperations operations={operations} />}
    </Liste>
  );
}

/** Référence, avec un lien vers l'ordre quand l'opération passe par la file de validation. */
function Reference({ reference, type }: Operation) {
  const { voir } = usePermissions();
  if ((type !== 'achat' && type !== 'vente') || !voir('ordres.voir')) return reference;
  return (
    <Link href={lienOrdre(reference)} className="inline-flex min-h-6 items-center text-primary-text underline">
      {reference}
    </Link>
  );
}

function TableauOperations({ operations }: { operations: Operation[] }) {
  const t = useTranslations('admin.clients.operations');
  const format = useFormatter();
  const decrire = useDecrireOperation();
  // Le signe n'a de sens que pour le client.
  const montant = (operation: Operation) => decrire(operation).montant.replace(/^[+-]/, '');
  const dater = (iso: string) => format.dateTime(new Date(iso), { dateStyle: 'short', timeStyle: 'short' });
  return (
    <>
      <ul className="tablette:hidden">
        {operations.map((operation) => (
          <li key={operation.reference} className={`flex min-h-16 items-center gap-3 py-2.5 ${LIGNE}`}>
            <div className="min-w-0 flex-1">
              <p className="text-body-small font-semibold">
                {t(`types.${operation.type}`)} · <span className={classeMontant(operation)}>{montant(operation)}</span>
              </p>
              <p className="text-caption font-normal text-text-3">
                <Reference {...operation} /> · {dater(operation.dateCreation)}
              </p>
            </div>
            <EtiquetteStatut statut={operation.statut} />
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left text-body-small tablette:table">
        <thead>
          <tr className={ENTETE}>
            <th className="px-2.5 py-2.5">{t('colonnes.ordre')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.type')}</th>
            <th className="px-2.5 py-2.5 text-right">{t('colonnes.montant')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.date')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.statut')}</th>
          </tr>
        </thead>
        <tbody>
          {operations.map((operation) => (
            <tr key={operation.reference} className={LIGNE}>
              <td className="px-2.5 py-3 whitespace-nowrap">
                <Reference {...operation} />
              </td>
              <td className="px-2.5 py-3">{t(`types.${operation.type}`)}</td>
              <td className="px-2.5 py-3 text-right font-bold">
                <span className={classeMontant(operation)}>{montant(operation)}</span>
              </td>
              <td className="px-2.5 py-3 whitespace-nowrap text-text-2">{dater(operation.dateCreation)}</td>
              <td className="px-2.5 py-3">
                <EtiquetteStatut statut={operation.statut} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function SoldesClient({ client: { soldes } }: { client: FicheClient }) {
  const t = useTranslations('admin.clients.soldes');
  const langue = useLocale();
  if (soldes.length === 0) return <EtatVide icone={WalletIcon} titre={t('vide')} texte={t('videTexte')} />;
  return (
    <table className="w-full text-left text-body-small">
      <thead>
        <tr className={ENTETE}>
          <th className="py-2.5 pr-2.5">{t('crypto')}</th>
          <th className="py-2.5 pr-2.5 text-right">{t('disponible')}</th>
          <th className="py-2.5 text-right">{t('enAttente')}</th>
        </tr>
      </thead>
      <tbody>
        {soldes.map(({ symbole, disponible, enAttente }) => (
          <tr key={symbole} className={LIGNE}>
            <td className="py-3 pr-2.5 font-semibold">{symbole}</td>
            <td className="py-3 pr-2.5 text-right font-bold">{formaterQuantite(disponible, langue)}</td>
            <td className="py-3 text-right text-text-2">{formaterQuantite(enAttente, langue)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function IdentiteClient({ client }: { client: FicheClient }) {
  const t = useTranslations('admin.clients.identite');
  const { voir } = usePermissions();
  return (
    <>
      <dl>
        <LigneDetail libelle={t('etat')}>
          <EtiquetteIdentite etat={client.etatIdentite} />
        </LigneDetail>
        <LigneDetail libelle={t('niveau')}>{client.niveauVerification}</LigneDetail>
      </dl>
      {voir('kyc.voir') && <DemandesClient idUtilisateur={client.idUtilisateur} />}
    </>
  );
}

const TONS_DEMANDE: Record<LigneVerification['statut'], TonEtiquette> = {
  enAttente: 'info',
  enCours: 'info',
  validee: 'success',
  refusee: 'danger',
  nouveauDocumentDemande: 'warning',
};

function DemandesClient({ idUtilisateur }: { idUtilisateur: string }) {
  const t = useTranslations('admin.clients.identite');
  const identite = useTranslations('identite');
  const format = useFormatter();
  const enAttente = useVerifications({ etat: 'aTraiter', idUtilisateur });
  const traitees = useVerifications({ etat: 'traitees', idUtilisateur });
  const erreur = enAttente.error ?? traitees.error;
  if (erreur) {
    return (
      <ErreurChargement
        erreur={erreur}
        surNouvelEssai={() => Promise.all([enAttente.refetch(), traitees.refetch()])}
      />
    );
  }
  if (!enAttente.data || !traitees.data) return <SqueletteLignes nombre={2} />;
  const demandes = [...enAttente.data.pages, ...traitees.data.pages].flatMap(({ donnees }) => donnees);
  if (demandes.length === 0) {
    return <EtatVide icone={IdentificationCardIcon} titre={t('vide')} texte={t('videTexte')} />;
  }
  return (
    <>
      <h3 className="mt-4 text-subtitle">{t('demandes')}</h3>
      <ul>
        {demandes.map(({ idVerificationIdentite, typeDocument, dateSoumission, statut }) => (
          <li key={idVerificationIdentite} className={LIGNE}>
            <Link href={lienVerification(idVerificationIdentite)} className="flex min-h-16 items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block text-body-small font-semibold">{identite(`types.${typeDocument}`)}</span>
                <span className="block text-caption font-normal text-text-3">
                  {format.dateTime(new Date(dateSoumission), { dateStyle: 'long', timeStyle: 'short' })}
                </span>
              </span>
              <Etiquette ton={TONS_DEMANDE[statut]}>{identite(`demandes.${statut}`)}</Etiquette>
            </Link>
          </li>
        ))}
      </ul>
      <SuiteListe liste={traitees} />
    </>
  );
}

export function ConnexionsClient({ idUtilisateur }: { idUtilisateur: string }) {
  const t = useTranslations('admin.clients.connexions');
  const format = useFormatter();
  const liste = useConnexionsClient(idUtilisateur);
  return (
    <Liste liste={liste} vide={<EtatVide icone={SignInIcon} titre={t('vide')} texte={t('videTexte')} />}>
      {(connexions) => (
        <ul>
          {connexions.map(({ idTentative, date, estReussie, motifEchec, adresseIpMasquee, nomAppareil, ville }) => (
            <li key={idTentative} className={`flex min-h-16 items-center gap-3 py-2.5 ${LIGNE}`}>
              <div className="min-w-0 flex-1">
                <p className="text-body-small font-semibold">{nomAppareil ?? t('appareilInconnu')}</p>
                <p className="text-caption font-normal text-text-3">
                  <time dateTime={date}>
                    {format.dateTime(new Date(date), { dateStyle: 'short', timeStyle: 'short' })}
                  </time>
                  {' · '}
                  {[adresseIpMasquee, ville].filter(Boolean).join(' · ')}
                </p>
              </div>
              <Etiquette ton={estReussie ? 'success' : 'danger'}>
                {estReussie ? t('reussie') : t(`echecs.${motifEchec ?? 'autre'}`)}
              </Etiquette>
            </li>
          ))}
        </ul>
      )}
    </Liste>
  );
}
