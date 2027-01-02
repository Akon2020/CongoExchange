'use client';

import {
  ArrowsClockwiseIcon,
  CaretRightIcon,
  CheckCircleIcon,
  FunnelSimpleIcon,
  MagnifyingGlassIcon,
  PaperPlaneTiltIcon,
} from '@phosphor-icons/react/ssr';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Attente } from '@/components/admin/Attente';
import { Chiffres } from '@/components/admin/Chiffres';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { SuiteListe } from '@/components/commun/SuiteListe';
import { Avatar } from '@/components/ui/Avatar';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Puce } from '@/components/ui/Controles';
import { EtatVide, SqueletteLignes } from '@/components/ui/Etats';
import { Etiquette } from '@/components/ui/Etiquette';
import { EtiquetteStatut } from '@/components/ui/EtiquetteStatut';
import { Filtre } from '@/components/ui/Filtre';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { usePays } from '@/hooks/useDonnees';
import { useActualisationAuto, useOrdres, useResumeOrdres, type FiltresOrdres } from '@/hooks/useSuivi';
import { Link } from '@/i18n/navigation';
import type { LigneOrdre } from '@/lib/api/services';
import { formaterDecimal, formaterMontant } from '@/lib/format';
import {
  CelluleClient,
  ENTETE_TABLEAU,
  LIGNE_TABLEAU,
  nommer,
  RechercheActive,
  useCrypto,
  useFiltresAdresse,
} from './elements';

type Vue = NonNullable<FiltresOrdres['vue']>;
const VUES = ['aTraiter', 'aMoi', 'enRetard', 'traites'] as const satisfies Vue[];
const TYPES = ['achat', 'vente'] as const;

const FILE = '/admin/operations/file-de-validation';
export const lienOrdre = (reference: string) => `${FILE}/${reference.toLowerCase()}`;

/** Une recherche porte sur tous les ordres, sauf si une file est choisie. */
export function FileValidation() {
  const t = useTranslations('admin.operations.ordres');
  const operations = useTranslations('admin.operations');
  const langue = useLocale();
  const { lire, filtrer, effacer, recherche, estTropCourte } = useFiltresAdresse();
  const [auto, setAuto] = useState(true);
  useActualisationAuto(auto);
  const { data: resume } = useResumeOrdres();
  const { data: pays } = usePays();
  const operateurs = [...new Map(pays?.flatMap((p) => p.operateurs).map((o) => [o.code, o.nom])).entries()];

  const vue: Vue = VUES.find((nom) => nom === lire('vue')) ?? (recherche ? 'tous' : 'aTraiter');
  const type = TYPES.find((nom) => nom === lire('type'));
  const operateur = lire('moyen').slice(0, 40) || undefined;
  const estFiltree = Boolean(type ?? operateur) || recherche !== '';
  const liste = useOrdres({
    vue,
    type,
    operateur,
    recherche: estTropCourte ? undefined : recherche || undefined,
    limite: 50,
  });
  const ordres = liste.data?.pages.flatMap(({ donnees }) => donnees);

  return (
    <>
      <ChiffresOrdres />
      <Carte>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {VUES.map((nom) => (
            <Puce key={nom} active={nom === vue} onClick={() => filtrer({ vue: nom === vue ? undefined : nom })}>
              {resume
                ? operations('compte', {
                    nom: t(`vues.${nom}`),
                    nombre: formaterDecimal(String(resume[nom]), langue),
                  })
                : t(`vues.${nom}`)}
            </Puce>
          ))}
          <div className="flex flex-wrap gap-2 bureau:ml-auto">
            <Filtre
              surCarte
              icone={FunnelSimpleIcon}
              aria-label={t('colonnes.type')}
              value={type ?? ''}
              onChange={({ target }) => filtrer({ type: target.value || undefined })}
            >
              <option value="">{t('tousTypes')}</option>
              {TYPES.map((nom) => (
                <option key={nom} value={nom}>
                  {t(`types.${nom}`)}
                </option>
              ))}
            </Filtre>
            <Filtre
              surCarte
              icone={FunnelSimpleIcon}
              aria-label={t('colonnes.moyen')}
              value={operateur ?? ''}
              onChange={({ target }) => filtrer({ moyen: target.value || undefined })}
            >
              <option value="">{t('tousMoyens')}</option>
              {operateurs.map(([code, nom]) => (
                <option key={code} value={code}>
                  {nom}
                </option>
              ))}
            </Filtre>
            <button
              type="button"
              aria-pressed={auto}
              onClick={() => setAuto(!auto)}
              className="hidden min-h-9 items-center gap-2 rounded-full bg-surface-2 px-4 text-label text-text-2 bureau:inline-flex"
            >
              <ArrowsClockwiseIcon className={auto ? 'size-4 text-success' : 'size-4'} weight="bold" aria-hidden />
              {t(auto ? 'actualisation' : 'actualisationArretee')}
            </button>
          </div>
          <RechercheActive recherche={recherche} surRetrait={() => filtrer({ recherche: undefined })} />
        </div>
        {estTropCourte && <p className="mb-3 text-body-small text-text-2">{operations('rechercheCourte')}</p>}
        {liste.isPending && <SqueletteLignes nombre={6} />}
        {liste.error && !ordres && <ErreurChargement erreur={liste.error} surNouvelEssai={liste.refetch} />}
        {ordres?.length === 0 &&
          (estFiltree ? (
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
              icone={CheckCircleIcon}
              titre={t(vue === 'traites' ? 'aucunTraite.titre' : 'vide.titre')}
              texte={t(vue === 'traites' ? 'aucunTraite.texte' : 'vide.texte')}
              action={
                vue !== 'traites' && (
                  <Bouton variante="secondaire" onClick={() => filtrer({ vue: 'traites' })}>
                    {t('vide.action')}
                  </Bouton>
                )
              }
            />
          ))}
        {ordres && ordres.length > 0 && <Tableau ordres={ordres} cible={resume?.delaiCibleMinutes} />}
        <SuiteListe liste={liste} />
      </Carte>
    </>
  );
}

function ChiffresOrdres() {
  const t = useTranslations('admin.operations.ordres');
  const { data, error, refetch } = useResumeOrdres();
  const ecart =
    data && data.delaiMoyenMinutes !== null && data.delaiMoyenVeilleMinutes !== null
      ? data.delaiMoyenMinutes - data.delaiMoyenVeilleMinutes
      : null;
  return (
    <Chiffres
      erreur={error}
      surNouvelEssai={refetch}
      chiffres={[
        { libelle: t('vues.aTraiter'), valeur: data?.aTraiter },
        {
          libelle: t('vues.enRetard'),
          valeur: data?.enRetard,
          detail: data && t('delaiCible', { minutes: data.delaiCibleMinutes }),
          ton: data?.enRetard ? 'erreur' : 'neutre',
        },
        {
          libelle: t('delaiMoyen'),
          valeur:
            data &&
            (data.delaiMoyenMinutes === null ? t('aucunDelai') : t('minutes', { minutes: data.delaiMoyenMinutes })),
          detail: ecart === null ? undefined : t('ecart', { ecart: ecart > 0 ? `+${ecart}` : String(ecart) }),
          ton: ecart !== null && ecart > 0 ? 'attention' : 'succes',
        },
        { libelle: t('vues.traites'), valeur: data?.traites },
      ]}
    />
  );
}

/** Ce que l'équipe attend de savoir : le paiement est déclaré, les cryptos sont reçues, ou l'ordre est fini. */
export function EtapeOrdre({ ordre: { type, statut, symbole, cryptosRecues } }: { ordre: LigneOrdre }) {
  const t = useTranslations('admin.operations.ordres');
  const estOuvert = statut === 'paiementDeclare' || statut === 'enVerification';
  if (type === 'vente' && estOuvert && cryptosRecues) {
    return (
      <Etiquette ton="success" icone={CheckCircleIcon}>
        {t('cryptosRecues', { symbole })}
      </Etiquette>
    );
  }
  if (type === 'vente' && statut === 'paiementDeclare') {
    return (
      <Etiquette ton="info" icone={PaperPlaneTiltIcon}>
        {t('cryptosDeclarees', { symbole })}
      </Etiquette>
    );
  }
  return <EtiquetteStatut statut={statut} />;
}

function Tableau({ ordres, cible }: { ordres: LigneOrdre[]; cible?: number }) {
  const t = useTranslations('admin.operations.ordres');
  const langue = useLocale();
  const format = useFormatter();
  const crypto = useCrypto();
  const fiat = ({ type, montantTotal, montantFiat, codeDevise }: LigneOrdre) =>
    codeDevise && formaterMontant(type === 'achat' ? montantTotal : (montantFiat ?? '0'), codeDevise, langue);
  const attente = ({ dateArrivee, dateFin, statut }: LigneOrdre) =>
    dateFin ? (
      <time dateTime={dateFin} className="text-caption whitespace-nowrap text-text-2">
        {format.dateTime(new Date(dateFin), { dateStyle: 'short', timeStyle: 'short' })}
      </time>
    ) : (
      dateArrivee && statut !== 'enAttentePaiement' && <Attente depuis={dateArrivee} cibleMinutes={cible} />
    );

  return (
    <>
      <ul className="tablette:hidden">
        {ordres.map((ordre) => (
          <li key={ordre.reference} className="border-b border-divider last:border-b-0">
            <Link href={lienOrdre(ordre.reference)} className="flex min-h-16 items-center gap-3 py-2.5">
              <Avatar nom={nommer(ordre.client)} neutre />
              <span className="min-w-0 flex-1">
                <span className="block text-body-small font-semibold">
                  {t(`types.${ordre.type}`)} · {crypto(ordre.montantCrypto, ordre.symbole)}
                </span>
                <span className="block text-caption font-normal text-text-3">
                  {ordre.reference} · {nommer(ordre.client)}
                </span>
              </span>
              {ordre.dateFin ? <EtiquetteStatut statut={ordre.statut} /> : attente(ordre)}
            </Link>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left text-body-small tablette:table">
        <thead>
          <tr className={ENTETE_TABLEAU}>
            <th className="px-2.5 py-2.5">{t('colonnes.ordre')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.client')}</th>
            <th className="hidden px-2.5 py-2.5 bureau:table-cell">{t('colonnes.type')}</th>
            <th className="px-2.5 py-2.5 text-right">{t('colonnes.crypto')}</th>
            <th className="hidden px-2.5 py-2.5 text-right bureau:table-cell">{t('colonnes.montant')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.moyen')}</th>
            <th className="hidden px-2.5 py-2.5 bureau:table-cell">{t('colonnes.etape')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.attente')}</th>
            <th className="hidden w-12 bureau:table-cell">
              <span className="sr-only">{t('colonnes.ouvrir')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {ordres.map((ordre) => (
            <tr key={ordre.reference} className={LIGNE_TABLEAU}>
              <td className="px-2.5 py-3 font-semibold whitespace-nowrap">
                {/* Le lien couvre toute la ligne. */}
                <Link href={lienOrdre(ordre.reference)} className="after:absolute after:inset-0">
                  {ordre.reference}
                </Link>
              </td>
              <td className="px-2.5 py-3">
                <CelluleClient client={ordre.client} />
              </td>
              <td className="hidden px-2.5 py-3 bureau:table-cell">
                <Etiquette>{t(`types.${ordre.type}`)}</Etiquette>
              </td>
              <td className="px-2.5 py-3 text-right font-bold whitespace-nowrap">
                {crypto(ordre.montantCrypto, ordre.symbole)}
              </td>
              <td className="hidden px-2.5 py-3 text-right whitespace-nowrap text-text-2 bureau:table-cell">
                {fiat(ordre)}
              </td>
              <td className="px-2.5 py-3">
                {ordre.operateur && (
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <PastilleOperateur petite nom={ordre.operateur.nom} couleur={ordre.operateur.couleurMarque} />
                    {ordre.operateur.nom}
                  </span>
                )}
              </td>
              <td className="hidden px-2.5 py-3 bureau:table-cell">
                <EtapeOrdre ordre={ordre} />
              </td>
              <td className="px-2.5 py-3">{attente(ordre)}</td>
              <td className="hidden py-3 bureau:table-cell">
                <span className="grid size-9 place-items-center rounded-full bg-surface-2">
                  <CaretRightIcon className="size-4" weight="bold" aria-hidden />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
