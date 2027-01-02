'use client';

import {
  ArrowRightIcon,
  CheckCircleIcon,
  MagnifyingGlassIcon,
  PaperPlaneTiltIcon,
  ShieldWarningIcon,
  XCircleIcon,
} from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Chiffres } from '@/components/admin/Chiffres';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { SuiteListe } from '@/components/commun/SuiteListe';
import { Avatar } from '@/components/ui/Avatar';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Puce } from '@/components/ui/Controles';
import { EtatVide, SqueletteLignes } from '@/components/ui/Etats';
import { Etiquette } from '@/components/ui/Etiquette';
import { EtiquetteStatut } from '@/components/ui/EtiquetteStatut';
import { Feuille } from '@/components/ui/Feuille';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { usePermissions } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useActionSuivi, useActualisationAuto, useEnvoi, useEnvois, useResumeEnvois } from '@/hooks/useSuivi';
import { servicesEnvoi, type Envoi, type LigneEnvoi, type Rejet } from '@/lib/api/services';
import { formaterDecimal, formaterMontant } from '@/lib/format';
import {
  CelluleClient,
  ENTETE_TABLEAU,
  EtiquetteVerifie,
  LIGNE_TABLEAU,
  LignesClient,
  nommer,
  RechercheActive,
  useCrypto,
  useDateHeure,
  useFiltresAdresse,
  useLibelleFrais,
} from './elements';
import { FormulaireRejet } from './FormulaireRejet';

const VUES = ['tous', 'bloques'] as const;

export function Transferts() {
  const t = useTranslations('admin.operations.transferts');
  const operations = useTranslations('admin.operations');
  const langue = useLocale();
  useActualisationAuto(true);
  const { lire, filtrer, effacer, recherche, estTropCourte } = useFiltresAdresse();
  const { data: resume, error, refetch } = useResumeEnvois();
  const vue = VUES.find((nom) => nom === lire('vue')) ?? 'tous';
  const liste = useEnvois({ vue, recherche: estTropCourte ? undefined : recherche || undefined, limite: 50 });
  const envois = liste.data?.pages.flatMap(({ donnees }) => donnees);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const usd = (montant: string | undefined) => montant && formaterMontant(montant, 'USD', langue);
  const seuil = resume && formaterMontant(resume.seuilControle, 'USDT', langue, 0);

  return (
    <>
      <Chiffres
        erreur={error}
        surNouvelEssai={refetch}
        chiffres={[
          { libelle: t('volume'), valeur: usd(resume?.volumeUsd) },
          { libelle: t('nombre'), valeur: resume && formaterDecimal(String(resume.nombre), langue) },
          { libelle: t('frais'), valeur: usd(resume?.fraisUsd) },
          {
            libelle: t('bloques'),
            valeur: resume?.bloques,
            detail: seuil && t('auDela', { seuil }),
            ton: 'attention',
          },
        ]}
      />
      <Carte>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-h3">{t('titre')}</h2>
          {VUES.map((nom) => (
            <Puce key={nom} active={nom === vue} onClick={() => filtrer({ vue: nom === 'tous' ? undefined : nom })}>
              {t(`vues.${nom}`)}
            </Puce>
          ))}
          <RechercheActive recherche={recherche} surRetrait={() => filtrer({ recherche: undefined })} />
        </div>
        {estTropCourte && <p className="mb-3 text-body-small text-text-2">{operations('rechercheCourte')}</p>}
        {liste.isPending && <SqueletteLignes />}
        {liste.error && !envois && <ErreurChargement erreur={liste.error} surNouvelEssai={liste.refetch} />}
        {envois?.length === 0 &&
          (recherche ? (
            <EtatVide
              icone={MagnifyingGlassIcon}
              titre={t('aucun.titre')}
              texte={t('aucun.texte')}
              action={
                <Bouton variante="secondaire" onClick={effacer}>
                  {operations('effacer')}
                </Bouton>
              }
            />
          ) : (
            <EtatVide
              icone={vue === 'bloques' ? CheckCircleIcon : PaperPlaneTiltIcon}
              titre={t(`vides.${vue}.titre`)}
              texte={t(`vides.${vue}.texte`)}
            />
          ))}
        {envois && envois.length > 0 && <Tableau envois={envois} surOuverture={setOuvert} />}
        <SuiteListe liste={liste} />
      </Carte>
      {seuil && <Bandeau>{t('seuilReglable', { seuil })}</Bandeau>}
      <Feuille
        large
        ouverte={ouvert !== null}
        surFermeture={() => setOuvert(null)}
        titre={ouvert ? t('titreDetail', { reference: ouvert }) : ''}
      >
        {ouvert && <DetailEnvoi key={ouvert} reference={ouvert} />}
      </Feuille>
    </>
  );
}

function StatutEnvoi({ envoi: { estBloque, statut } }: { envoi: LigneEnvoi }) {
  const t = useTranslations('admin.operations.transferts');
  if (!estBloque) return <EtiquetteStatut statut={statut} />;
  return (
    <Etiquette ton="info" icone={ShieldWarningIcon}>
      {t('bloque')}
    </Etiquette>
  );
}

function Tableau({ envois, surOuverture }: { envois: LigneEnvoi[]; surOuverture: (reference: string) => void }) {
  const t = useTranslations('admin.operations.transferts');
  const crypto = useCrypto();
  const dater = useDateHeure();
  return (
    <>
      <ul className="tablette:hidden">
        {envois.map((envoi) => (
          <li key={envoi.reference} className="border-b border-divider last:border-b-0">
            <button
              type="button"
              onClick={() => surOuverture(envoi.reference)}
              className="flex min-h-16 w-full items-center gap-3 py-2.5 text-left"
            >
              <Avatar nom={nommer(envoi.client)} neutre />
              <span className="min-w-0 flex-1">
                <span className="block text-body-small font-semibold">
                  {crypto(envoi.montantCrypto, envoi.symbole)}
                </span>
                <span className="block text-caption font-normal text-text-3">
                  {t('deVers', { emetteur: nommer(envoi.client), destinataire: nommer(envoi.destinataire) })}
                </span>
              </span>
              <StatutEnvoi envoi={envoi} />
            </button>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left text-body-small tablette:table">
        <thead>
          <tr className={ENTETE_TABLEAU}>
            <th className="px-2.5 py-2.5">{t('colonnes.ordre')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.emetteur')}</th>
            <th className="hidden w-8 bureau:table-cell" aria-hidden />
            <th className="px-2.5 py-2.5">{t('colonnes.destinataire')}</th>
            <th className="px-2.5 py-2.5 text-right">{t('colonnes.montant')}</th>
            <th className="hidden px-2.5 py-2.5 text-right bureau:table-cell">{t('colonnes.frais')}</th>
            <th className="hidden px-2.5 py-2.5 bureau:table-cell">{t('colonnes.date')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.statut')}</th>
          </tr>
        </thead>
        <tbody>
          {envois.map((envoi) => (
            <tr key={envoi.reference} className={LIGNE_TABLEAU}>
              <td className="px-2.5 py-3 whitespace-nowrap">
                {/* Le bouton couvre toute la ligne. */}
                <button
                  type="button"
                  onClick={() => surOuverture(envoi.reference)}
                  className="cursor-pointer after:absolute after:inset-0"
                >
                  {envoi.reference}
                </button>
              </td>
              <td className="px-2.5 py-3">
                <CelluleClient client={envoi.client} />
              </td>
              <td className="hidden bureau:table-cell">
                <ArrowRightIcon className="size-4 text-text-3" aria-hidden />
              </td>
              <td className="px-2.5 py-3">
                <CelluleClient client={envoi.destinataire} />
              </td>
              <td className="px-2.5 py-3 text-right font-bold whitespace-nowrap">
                {crypto(envoi.montantCrypto, envoi.symbole)}
              </td>
              <td className="hidden px-2.5 py-3 text-right whitespace-nowrap text-text-2 bureau:table-cell">
                {crypto(envoi.montantFrais, envoi.uniteFrais)}
              </td>
              <td className="hidden px-2.5 py-3 whitespace-nowrap text-text-2 bureau:table-cell">
                {dater(envoi.dateCreation)}
              </td>
              <td className="px-2.5 py-3">
                <StatutEnvoi envoi={envoi} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function DetailEnvoi({ reference }: { reference: string }) {
  const { data, error, refetch } = useEnvoi(reference);
  if (data) return <ContenuEnvoi envoi={data} />;
  return error ? <ErreurChargement erreur={error} surNouvelEssai={refetch} /> : <SqueletteLignes nombre={5} />;
}

function ContenuEnvoi({ envoi }: { envoi: Envoi }) {
  const t = useTranslations('admin.operations.transferts');
  const operations = useTranslations('admin.operations');
  const crypto = useCrypto();
  const dater = useDateHeure();
  const libelleFrais = useLibelleFrais();
  const messageErreur = useMessageErreur();
  const { agir } = usePermissions();
  const [refuse, setRefuse] = useState(false);
  const fermer = () => setRefuse(false);
  const { reference, symbole, client, destinataire } = envoi;
  const deblocage = useActionSuivi('envoi', reference, () => servicesEnvoi.debloquer(reference));
  const refus = useActionSuivi('envoi', reference, (choix: Rejet) => servicesEnvoi.refuser(reference, choix), fermer);

  if (refuse) {
    return (
      <FormulaireRejet
        motifs={['autre']}
        consequence={t('refusConsequence', { montant: crypto(envoi.montantTotal, symbole) })}
        enCours={refus.isPending}
        erreur={refus.error ? messageErreur(refus.error) : undefined}
        surFermeture={fermer}
        surEnvoi={(choix) => refus.mutate(choix)}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-h2">{crypto(envoi.montantCrypto, symbole)}</p>
        <StatutEnvoi envoi={envoi} />
      </div>
      {envoi.motifEchec && <Bandeau ton="erreur">{envoi.motifEchec}</Bandeau>}
      <dl>
        <LigneDetail libelle={t('colonnes.emetteur')}>{nommer(client)}</LigneDetail>
        <LignesClient client={client} synthese={envoi.synthese} />
        <LigneDetail libelle={t('colonnes.destinataire')}>{nommer(destinataire)}</LigneDetail>
        <LigneDetail libelle={t('identiteDestinataire')}>
          <EtiquetteVerifie client={destinataire} />
        </LigneDetail>
        <LigneDetail libelle={libelleFrais(envoi)}>{crypto(envoi.montantFrais, envoi.uniteFrais)}</LigneDetail>
        <LigneDetail libelle={t('totalDebite')}>{crypto(envoi.montantTotal, symbole)}</LigneDetail>
        <LigneDetail libelle={t('colonnes.date')}>{dater(envoi.dateCreation)}</LigneDetail>
        {envoi.message && <LigneDetail libelle={t('message')}>{envoi.message}</LigneDetail>}
      </dl>
      {deblocage.error && <Bandeau ton="erreur">{messageErreur(deblocage.error)}</Bandeau>}
      {envoi.estBloque && agir('envois.controler') && (
        <div className="flex flex-wrap justify-end gap-3">
          <Bouton
            variante="danger"
            taille="compact"
            onClick={() => {
              refus.reset();
              setRefuse(true);
            }}
          >
            <XCircleIcon className="size-5" weight="bold" aria-hidden />
            {operations('refuser')}
          </Bouton>
          <Bouton taille="compact" chargement={deblocage.isPending} onClick={() => deblocage.mutate()}>
            <CheckCircleIcon className="size-5" weight="bold" aria-hidden />
            {t('debloquer')}
          </Bouton>
        </div>
      )}
    </div>
  );
}
