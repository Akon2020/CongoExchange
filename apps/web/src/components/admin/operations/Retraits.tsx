'use client';

import {
  ArrowSquareOutIcon,
  CheckCircleIcon,
  HashIcon,
  MagnifyingGlassIcon,
  XCircleIcon,
} from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Attente } from '@/components/admin/Attente';
import { champRefuse } from '@/components/client/echanger/cotation';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { SuiteListe } from '@/components/commun/SuiteListe';
import { Avatar } from '@/components/ui/Avatar';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { BoutonCopier } from '@/components/ui/BoutonCopier';
import { Carte } from '@/components/ui/Carte';
import { Champ } from '@/components/ui/Champ';
import { Puce } from '@/components/ui/Controles';
import { EtatVide, SqueletteLignes } from '@/components/ui/Etats';
import { EtiquetteStatut } from '@/components/ui/EtiquetteStatut';
import { Feuille } from '@/components/ui/Feuille';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { usePermissions, useProfilMembre } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useActionSuivi, useActualisationAuto, useResumeRetraits, useRetrait, useRetraits } from '@/hooks/useSuivi';
import type { FiltresRetraits } from '@/hooks/useSuivi';
import { servicesRetrait, type LigneRetrait, type Rejet, type Retrait } from '@/lib/api/services';
import { abregerAdresse, formaterDecimal, formaterMontant } from '@/lib/format';
import {
  CelluleClient,
  Code,
  ENTETE_TABLEAU,
  LIGNE_TABLEAU,
  LignesClient,
  nommer,
  RechercheActive,
  useCrypto,
  useDateHeure,
  useFiltresAdresse,
  useLibelleFrais,
} from './elements';
import { FormulaireRejet, MOTIFS } from './FormulaireRejet';

type Vue = NonNullable<FiltresRetraits['vue']>;
const VUES = ['aApprouver', 'aEnvoyer', 'traites'] as const satisfies Vue[];

/** Ce que ce membre peut faire du retrait. L'API vérifie les mêmes règles. */
function useDroitsRetrait() {
  const { agir } = usePermissions();
  const { data: moi } = useProfilMembre();
  return ({ statut, validations, exigeSuperAdmin }: LigneRetrait) => {
    const premiere = validations.length === 0;
    const dejaValide = validations.some(({ idMembre }) => idMembre === moi?.idMembre);
    const enAttente = statut === 'enVerification';
    const secondNiveau = agir('retraits.validerNiveau2');
    return {
      dejaValide: enAttente && dejaValide,
      peutValider:
        enAttente &&
        (premiere
          ? agir('retraits.validerNiveau1')
          : !dejaValide && secondNiveau && (!exigeSuperAdmin || agir('retraits.validerSeuil'))),
      attendSuperAdmin: enAttente && !premiere && !dejaValide && exigeSuperAdmin && !agir('retraits.validerSeuil'),
      peutEnvoyer: statut === 'enTraitement' && secondNiveau,
      peutRejeter:
        (enAttente && agir('retraits.validerNiveau1')) || ((enAttente || statut === 'enTraitement') && secondNiveau),
    };
  };
}

export function Retraits() {
  const t = useTranslations('admin.operations.retraits');
  const operations = useTranslations('admin.operations');
  const langue = useLocale();
  useActualisationAuto(true);
  const { lire, filtrer, effacer, recherche, estTropCourte } = useFiltresAdresse();
  const { data: resume } = useResumeRetraits();
  const vue: Vue = VUES.find((nom) => nom === lire('vue')) ?? (recherche ? 'tous' : 'aApprouver');
  const liste = useRetraits({ vue, recherche: estTropCourte ? undefined : recherche || undefined, limite: 50 });
  const retraits = liste.data?.pages.flatMap(({ donnees }) => donnees);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const compte = (nom: (typeof VUES)[number]) =>
    resume && nom !== 'traites'
      ? operations('compte', { nom: t(`vues.${nom}`), nombre: formaterDecimal(String(resume[nom]), langue) })
      : t(`vues.${nom}`);

  return (
    <>
      <Bandeau ton="attention">
        {t('regle')} {resume && t('seuil', { seuil: formaterMontant(resume.seuilSuperAdmin, 'USDT', langue, 0) })}
      </Bandeau>
      <Carte>
        <h2 className="mb-3 text-h3">{t(`titres.${vue}`)}</h2>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {VUES.map((nom) => (
            <Puce key={nom} active={nom === vue} onClick={() => filtrer({ vue: nom === vue ? undefined : nom })}>
              {compte(nom)}
            </Puce>
          ))}
          <RechercheActive recherche={recherche} surRetrait={() => filtrer({ recherche: undefined })} />
        </div>
        {estTropCourte && <p className="mb-3 text-body-small text-text-2">{operations('rechercheCourte')}</p>}
        {liste.isPending && <SqueletteLignes />}
        {liste.error && !retraits && <ErreurChargement erreur={liste.error} surNouvelEssai={liste.refetch} />}
        {retraits?.length === 0 && (
          <EtatVide
            icone={recherche ? MagnifyingGlassIcon : CheckCircleIcon}
            titre={t(recherche ? 'aucun.titre' : `vides.${vue}.titre`)}
            texte={t(recherche ? 'aucun.texte' : `vides.${vue}.texte`)}
            action={
              recherche && (
                <Bouton variante="secondaire" onClick={effacer}>
                  {operations('effacer')}
                </Bouton>
              )
            }
          />
        )}
        {retraits && retraits.length > 0 && <Tableau retraits={retraits} surOuverture={setOuvert} />}
        <SuiteListe liste={liste} />
      </Carte>
      <Feuille
        large
        ouverte={ouvert !== null}
        surFermeture={() => setOuvert(null)}
        titre={ouvert ? t('titreDetail', { reference: ouvert }) : ''}
      >
        {ouvert && <DetailRetrait key={ouvert} reference={ouvert} />}
      </Feuille>
    </>
  );
}

function Validations({ validations }: Pick<LigneRetrait, 'validations'>) {
  const t = useTranslations('admin.operations.retraits');
  return (
    <span className="flex items-center gap-1.5 text-caption whitespace-nowrap">
      {[0, 1].map((rang) => (
        <span
          key={rang}
          aria-hidden
          className={clsx('h-1 w-5 rounded-full', validations[rang] ? 'bg-success' : 'bg-surface-3')}
        />
      ))}
      <span className="ml-1.5">
        {[t('validationsSur', { nombre: validations.length }), ...validations.map(({ nom }) => nom)].join(' · ')}
      </span>
    </span>
  );
}

function Tableau({ retraits, surOuverture }: { retraits: LigneRetrait[]; surOuverture: (reference: string) => void }) {
  const t = useTranslations('admin.operations.retraits');
  const client = useTranslations('admin.operations.client');
  const crypto = useCrypto();
  const droitsDe = useDroitsRetrait();
  const montant = ({ montantCrypto, symbole }: LigneRetrait) => crypto(montantCrypto, symbole);
  const delai = ({ dateArrivee, dateFin, statut }: LigneRetrait) =>
    dateFin ? <EtiquetteStatut statut={statut} /> : dateArrivee && <Attente depuis={dateArrivee} />;
  const action = (retrait: LigneRetrait) => {
    const { peutValider, peutEnvoyer } = droitsDe(retrait);
    return peutValider ? 'valider' : peutEnvoyer ? 'envoyer' : 'voir';
  };
  return (
    <>
      <ul className="tablette:hidden">
        {retraits.map((retrait) => (
          <li key={retrait.reference} className="border-b border-divider last:border-b-0">
            <button
              type="button"
              onClick={() => surOuverture(retrait.reference)}
              className="flex min-h-16 w-full items-center gap-3 py-2.5 text-left"
            >
              <Avatar nom={nommer(retrait.client)} neutre />
              <span className="min-w-0 flex-1">
                <span className="block text-body-small font-semibold">{montant(retrait)}</span>
                <span className="block text-caption font-normal text-text-3">
                  {retrait.reference} · {t('validationsSur', { nombre: retrait.validations.length })}
                </span>
              </span>
              {delai(retrait)}
            </button>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left text-body-small tablette:table">
        <thead>
          <tr className={ENTETE_TABLEAU}>
            <th className="px-2.5 py-2.5">{t('colonnes.ordre')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.client')}</th>
            <th className="px-2.5 py-2.5 text-right">{t('colonnes.montant')}</th>
            <th className="hidden px-2.5 py-2.5 bureau:table-cell">{t('colonnes.adresse')}</th>
            <th className="hidden px-2.5 py-2.5 bureau:table-cell">{t('colonnes.validations')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.delai')}</th>
            <th className="w-36">
              <span className="sr-only">{t('colonnes.action')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {retraits.map((retrait) => {
            const cle = action(retrait);
            return (
              <tr key={retrait.reference} className={LIGNE_TABLEAU}>
                <td className="px-2.5 py-3 whitespace-nowrap">{retrait.reference}</td>
                <td className="px-2.5 py-3">
                  <CelluleClient
                    client={retrait.client}
                    detail={client(retrait.client.estVerifie ? 'identiteVerifiee' : 'identiteNonVerifiee')}
                  />
                </td>
                <td className="px-2.5 py-3 text-right font-bold whitespace-nowrap">{montant(retrait)}</td>
                <td className="hidden px-2.5 py-3 bureau:table-cell">
                  <Code>{abregerAdresse(retrait.adresse)}</Code>
                </td>
                <td className="hidden px-2.5 py-3 bureau:table-cell">
                  <Validations validations={retrait.validations} />
                </td>
                <td className="px-2.5 py-3">{delai(retrait)}</td>
                <td className="py-3">
                  <Bouton
                    taille="compact"
                    variante={cle === 'voir' ? 'secondaire' : 'principal'}
                    className="w-full"
                    onClick={() => surOuverture(retrait.reference)}
                  >
                    {t(`actions.${cle}`)}
                    <span className="sr-only">: {retrait.reference}</span>
                  </Bouton>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

function DetailRetrait({ reference }: { reference: string }) {
  const { data, error, refetch } = useRetrait(reference);
  if (data) return <ContenuRetrait retrait={data} />;
  return error ? <ErreurChargement erreur={error} surNouvelEssai={refetch} /> : <SqueletteLignes nombre={5} />;
}

function ContenuRetrait({ retrait }: { retrait: Retrait }) {
  const t = useTranslations('admin.operations.retraits');
  const operations = useTranslations('admin.operations');
  const langue = useLocale();
  const crypto = useCrypto();
  const dater = useDateHeure();
  const libelleFrais = useLibelleFrais();
  const messageErreur = useMessageErreur();
  const format = useFormatter();
  const { reference, symbole, validations, txid: txidEnvoye, exigeSuperAdmin } = retrait;
  const droits = useDroitsRetrait()(retrait);
  const [rejette, setRejette] = useState(false);
  const [txid, setTxid] = useState('');
  const fermer = () => setRejette(false);
  const validation = useActionSuivi('retrait', reference, () => servicesRetrait.valider(reference));
  const envoi = useActionSuivi('retrait', reference, () => servicesRetrait.confirmerEnvoi(reference, txid.trim()));
  const rejet = useActionSuivi(
    'retrait',
    reference,
    (choix: Rejet) => servicesRetrait.rejeter(reference, choix),
    fermer,
  );
  const refusTxid = champRefuse(envoi.error, 'txid');
  const erreur = validation.error ?? (refusTxid ? null : envoi.error);

  if (rejette) {
    return (
      <FormulaireRejet
        motifs={MOTIFS.retrait}
        consequence={t('rejetConsequence', { montant: crypto(retrait.montantTotal, symbole) })}
        enCours={rejet.isPending}
        erreur={rejet.error ? messageErreur(rejet.error) : undefined}
        surFermeture={fermer}
        surEnvoi={(choix) => rejet.mutate(choix)}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-h2">{crypto(retrait.montantCrypto, symbole)}</p>
        <EtiquetteStatut statut={retrait.statut} />
      </div>
      {retrait.motifEchec && <Bandeau ton="erreur">{retrait.motifEchec}</Bandeau>}
      {exigeSuperAdmin && retrait.statut === 'enVerification' && <Bandeau ton="attention">{t('superAdmin')}</Bandeau>}
      <dl>
        <LigneDetail libelle={operations('client.titre')}>{nommer(retrait.client)}</LigneDetail>
        <LignesClient client={retrait.client} synthese={retrait.synthese} />
        <LigneDetail libelle={t('valeur')}>{formaterMontant(retrait.valeurUsd, 'USD', langue)}</LigneDetail>
        <LigneDetail libelle={libelleFrais(retrait)}>{crypto(retrait.montantFrais, retrait.uniteFrais)}</LigneDetail>
        <LigneDetail libelle={t('aEnvoyer')}>{crypto(retrait.montantEnvoye, symbole)}</LigneDetail>
        <LigneDetail libelle={operations('reseau')}>{retrait.reseau?.nom}</LigneDetail>
        <LigneDetail libelle={operations('adresse')}>
          <Code>{retrait.adresse}</Code>
        </LigneDetail>
        <LigneDetail libelle={t('demandeLe')}>{dater(retrait.dateCreation)}</LigneDetail>
        <LigneDetail libelle={t('colonnes.validations')}>
          {validations.length === 0
            ? t('aucuneValidation')
            : format.list(
                validations.map(({ nom, date }) => t('validationPar', { nom, date: dater(date) })),
                { type: 'unit' },
              )}
        </LigneDetail>
        {txidEnvoye && (
          <LigneDetail libelle={operations('transaction')}>
            {retrait.lienExplorateur ? (
              <a
                href={retrait.lienExplorateur}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-8 items-center gap-1.5 text-primary-text"
              >
                <Code>{abregerAdresse(txidEnvoye)}</Code>
                <ArrowSquareOutIcon className="size-4" aria-hidden />
                <span className="sr-only">{operations('nouvelOnglet')}</span>
              </a>
            ) : (
              <Code>{txidEnvoye}</Code>
            )}
          </LigneDetail>
        )}
      </dl>
      {droits.dejaValide && <Bandeau>{t('secondeRequise')}</Bandeau>}
      {droits.attendSuperAdmin && <Bandeau>{t('superAdminRequis')}</Bandeau>}
      {droits.peutEnvoyer && (
        <>
          <div className="grid gap-2.5 tablette:grid-cols-2">
            <BoutonCopier texte={retrait.adresse} libelle={operations('copierAdresse')} />
            <BoutonCopier texte={retrait.montantEnvoye} libelle={operations('copierMontant')} />
          </div>
          <Champ
            libelle={operations('txidEnvoi')}
            icone={HashIcon}
            value={txid}
            onChange={({ target }) => setTxid(target.value)}
            autoComplete="off"
            spellCheck={false}
            maxLength={128}
            aide={t('txidAide')}
            erreur={refusTxid ? operations('txidInvalide') : undefined}
          />
        </>
      )}
      {erreur && <Bandeau ton="erreur">{messageErreur(erreur)}</Bandeau>}
      {(droits.peutRejeter || droits.peutValider || droits.peutEnvoyer) && (
        <div className="flex flex-wrap justify-end gap-3">
          {droits.peutRejeter && (
            <Bouton
              variante="danger"
              taille="compact"
              onClick={() => {
                rejet.reset();
                setRejette(true);
              }}
            >
              <XCircleIcon className="size-5" weight="bold" aria-hidden />
              {operations('rejeter')}
            </Bouton>
          )}
          {droits.peutValider && (
            <Bouton taille="compact" chargement={validation.isPending} onClick={() => validation.mutate()}>
              <CheckCircleIcon className="size-5" weight="bold" aria-hidden />
              {t(validations.length === 0 ? 'premiereValidation' : 'secondeValidation')}
            </Bouton>
          )}
          {droits.peutEnvoyer && (
            <Bouton
              taille="compact"
              disabled={txid.trim() === ''}
              chargement={envoi.isPending}
              onClick={() => envoi.mutate()}
            >
              <CheckCircleIcon className="size-5" weight="bold" aria-hidden />
              {t('confirmerEnvoi')}
            </Bouton>
          )}
        </div>
      )}
    </div>
  );
}
