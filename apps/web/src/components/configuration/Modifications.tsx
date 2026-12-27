'use client';

import { ArrowRightIcon, CheckIcon, ClockCounterClockwiseIcon, HourglassIcon } from '@phosphor-icons/react/ssr';
import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useState } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, BoutonTexte } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { EtatVide, SqueletteLignes } from '@/components/ui/Etats';
import { Etiquette } from '@/components/ui/Etiquette';
import { Feuille } from '@/components/ui/Feuille';
import { useActualiserReglages } from '@/hooks/useConfiguration';
import { useModificationsEnAttente, usePermissions, useProfilMembre } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { api, lire } from '@/lib/api/navigateur';
import type { Modification } from '@/lib/api/services';
import { useAnnonceDemande, type Annonce } from './annonces';
import { AttenteDonnees, FormulaireMotif } from './EcranReglages';
import { useDecrireModification } from './textes';

type Action = { type: 'approuver' | 'annuler' | 'refuser' | 'restaurer'; modification: Modification; motif?: string };

async function envoyer({ type, modification: { idModification }, motif = '' }: Action): Promise<Modification[]> {
  const params = { path: { idModification } };
  const racine = '/v1/configuration/modifications/{idModification}' as const;
  switch (type) {
    case 'approuver':
      return [await lire(api.equipe.POST(`${racine}/approbation`, { params }))];
    case 'annuler':
      return [await lire(api.equipe.POST(`${racine}/annulation`, { params }))];
    case 'refuser':
      return [await lire(api.equipe.POST(`${racine}/refus`, { params, body: { motif } }))];
    case 'restaurer':
      return (await lire(api.equipe.POST(`${racine}/restauration`, { params, body: { motif } }))).donnees;
  }
}

export function Modifications() {
  const t = useTranslations('configuration.modifications');
  const messageErreur = useMessageErreur();
  const annoncer = useAnnonceDemande();
  const actualiser = useActualiserReglages();
  const enAttente = useModificationsEnAttente();
  const [annonce, setAnnonce] = useState<Annonce>();
  const [aMotiver, setAMotiver] = useState<Action | null>(null);
  const action = useMutation({
    mutationFn: envoyer,
    onSuccess: (modifications, { type, modification }) => {
      setAMotiver(null);
      setAnnonce(
        type === 'restaurer'
          ? annoncer(modifications)
          : { ton: 'succes', texte: t(`faites.${type}`, { nom: modification.libelle }) },
      );
    },
    onSettled: () => actualiser(),
  });
  const lancer = (demande: Action) => {
    setAnnonce(undefined);
    action.mutate(demande);
  };
  const ouvrir = (demande: Action) => {
    action.reset();
    setAMotiver(demande);
  };
  const demandes = enAttente.data;

  return (
    <>
      <Bandeau>{t('quatreYeux')}</Bandeau>
      {annonce && <Bandeau ton={annonce.ton}>{annonce.texte}</Bandeau>}
      {action.error && !aMotiver && <Bandeau ton="erreur">{messageErreur(action.error)}</Bandeau>}
      {!demandes ? (
        <AttenteDonnees lectures={[enAttente]} />
      ) : (
        <>
          <h2 className="text-h3">{t('enAttente', { nombre: demandes.length })}</h2>
          {demandes.length === 0 ? (
            <Carte>
              <EtatVide icone={CheckIcon} titre={t('aucune')} texte={t('aucuneTexte')} />
            </Carte>
          ) : (
            <ul className="grid items-start gap-4 tablette:gap-5 bureau:grid-cols-2">
              {demandes.map((modification) => (
                <li key={modification.idModification}>
                  <CarteDemande
                    modification={modification}
                    enCours={
                      action.isPending && action.variables.modification.idModification === modification.idModification
                        ? action.variables.type
                        : null
                    }
                    surApprobation={() => lancer({ type: 'approuver', modification })}
                    surAnnulation={() => lancer({ type: 'annuler', modification })}
                    surRefus={() => ouvrir({ type: 'refuser', modification })}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <Historique surRestauration={(modification) => ouvrir({ type: 'restaurer', modification })} />
      <Feuille
        ouverte={aMotiver !== null}
        surFermeture={() => setAMotiver(null)}
        titre={aMotiver?.type === 'refuser' ? t('refuser') : t('restaurer')}
      >
        {aMotiver && (
          <FormulaireMotif
            action={aMotiver.type === 'refuser' ? t('refuser') : t('restaurer')}
            danger={aMotiver.type === 'refuser'}
            enCours={action.isPending}
            erreur={action.error ? messageErreur(action.error) : undefined}
            surFermeture={() => setAMotiver(null)}
            surEnvoi={(motif) => lancer({ ...aMotiver, motif })}
          >
            <p className="text-body-small text-text-2">
              {t(aMotiver.type === 'refuser' ? 'refusTexte' : 'restaurationTexte', {
                nom: aMotiver.modification.libelle,
              })}
            </p>
            {aMotiver.type === 'restaurer' && <Changements modification={inverser(aMotiver.modification)} />}
          </FormulaireMotif>
        )}
      </Feuille>
    </>
  );
}

/** Une restauration remet les valeurs d'avant. */
const inverser = (modification: Modification): Modification => ({
  ...modification,
  avant: modification.apres,
  apres: modification.avant,
});

/** Valeur d'avant barrée, puis nouvelle valeur. Une création n'a pas de valeur d'avant. */
function Changements({ modification }: { modification: Modification }) {
  const t = useTranslations('configuration.modifications');
  const lignes = useDecrireModification()(modification);
  return (
    <ul className="flex flex-col gap-2.5">
      {lignes.map(({ champ, avant, apres }) => (
        <li key={champ}>
          {champ && <p className="mb-1 text-caption text-text-2">{champ}</p>}
          <p className="flex flex-wrap items-center gap-3 text-subtitle">
            {modification.nature === 'modification' && (
              <>
                <del className="max-w-full rounded-sm bg-danger-soft px-3 py-1 break-words text-danger">
                  <span className="sr-only">{t('avant')} </span>
                  {avant}
                </del>
                <ArrowRightIcon className="size-5 shrink-0 text-text-2" aria-hidden />
              </>
            )}
            <ins className="max-w-full rounded-sm bg-success-soft px-3 py-1 break-words text-success no-underline">
              <span className="sr-only">{t('apres')} </span>
              {apres}
            </ins>
          </p>
        </li>
      ))}
    </ul>
  );
}

interface PropsCarte {
  modification: Modification;
  enCours: Action['type'] | null;
  surApprobation: () => void;
  surAnnulation: () => void;
  surRefus: () => void;
}

function CarteDemande({ modification, enCours, surApprobation, surAnnulation, surRefus }: PropsCarte) {
  const t = useTranslations('configuration.modifications');
  const sections = useTranslations('configuration.sections');
  const format = useFormatter();
  const maintenant = useNow();
  const { agir } = usePermissions();
  const moi = useProfilMembre().data?.idMembre;
  const { section, demandeur, dateCreation, libelle, motif } = modification;
  const estMienne = demandeur.idMembre === moi;
  const concerneOrdres = section === 'tauxFrais' || section === 'reglesLimites';
  const details = [
    [t('motif'), motif],
    [t('dateEffet'), t('desApprobation')],
    ...(concerneOrdres ? [[t('impact'), t('impactOrdres')]] : []),
  ];

  return (
    <Carte>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-caption text-text-2">
          {t('demandee', {
            section: sections(section),
            nom: demandeur.nom,
            quand: format.relativeTime(new Date(dateCreation), maintenant),
          })}
        </p>
        <Etiquette ton="warning" icone={HourglassIcon}>
          {t('statuts.enAttente')}
        </Etiquette>
      </div>
      <h3 className="mt-1 mb-2.5 text-subtitle">{libelle}</h3>
      <Changements modification={modification} />
      <dl className="mt-3 text-body-small">
        {details.map(([nom, valeur]) => (
          <div
            key={nom}
            className="flex min-h-11 items-center justify-between gap-4 border-b border-divider py-2 last:border-b-0"
          >
            <dt className="shrink-0 text-text-2">{nom}</dt>
            <dd className="min-w-0 text-right font-semibold break-words">{valeur}</dd>
          </div>
        ))}
      </dl>
      {estMienne ? (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
          <p className="flex-1 basis-50 text-caption text-text-2">{t('maDemande')}</p>
          <Bouton variante="secondaire" taille="compact" chargement={enCours === 'annuler'} onClick={surAnnulation}>
            {t('annuler')}
          </Bouton>
        </div>
      ) : (
        agir('configuration.approuver') && (
          <div className="mt-3 flex justify-end gap-2">
            <Bouton variante="danger" taille="compact" disabled={enCours !== null} onClick={surRefus}>
              {t('refuser')}
            </Bouton>
            <Bouton taille="compact" chargement={enCours === 'approuver'} onClick={surApprobation}>
              <CheckIcon className="size-4.5" weight="bold" aria-hidden />
              {t('approuver')}
            </Bouton>
          </div>
        )
      )}
    </Carte>
  );
}

function Historique({ surRestauration }: { surRestauration: (modification: Modification) => void }) {
  const t = useTranslations('configuration.modifications');
  const sections = useTranslations('configuration.sections');
  const commun = useTranslations('configuration');
  const format = useFormatter();
  const decrire = useDecrireModification();
  const historique = useInfiniteQuery({
    queryKey: ['reglages', 'historique'],
    queryFn: ({ pageParam }) =>
      lire(
        api.equipe.GET('/v1/configuration/modifications', {
          params: { query: { curseur: pageParam ?? undefined, limite: 50 } },
        }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: ({ curseurSuivant }) => curseurSuivant,
  });
  const { agir } = usePermissions();
  const lignes = historique.data?.pages
    .flatMap(({ donnees }) => donnees)
    .filter(({ statut }) => statut !== 'enAttente')
    .map((modification) => {
      const { libelle, nature, demandeur, approbateur, statut } = modification;
      const changements = decrire(modification).map(({ champ, avant, apres }) =>
        [champ, t('vers', { avant, apres })].filter(Boolean).join(' : '),
      );
      const date = new Date(modification.dateDecision ?? modification.dateCreation);
      const refusee = statut === 'refusee' || statut === 'annulee';
      return {
        modification,
        date: format.dateTime(date, { dateStyle: 'short', timeStyle: 'short' }),
        texte: nature === 'creation' ? t('ajout', { nom: libelle }) : `${libelle} : ${changements.join(', ')}`,
        auteurs: approbateur
          ? t(statut === 'refusee' ? 'parRefuse' : 'parApprouve', { nom: demandeur.nom, approbateur: approbateur.nom })
          : demandeur.nom,
        etiquette: refusee && (
          <Etiquette ton={statut === 'refusee' ? 'danger' : 'muted'}>{t(`statuts.${statut}`)}</Etiquette>
        ),
        // L'API vérifie que le rôle peut changer ce réglage précis.
        restaurable: modification.estRestaurable && PERMISSIONS.some(agir),
      };
    });

  const restaurer = (modification: Modification) => (
    <BoutonTexte
      aria-label={t('restaurerElement', { nom: modification.libelle })}
      onClick={() => surRestauration(modification)}
    >
      {t('restaurer')}
    </BoutonTexte>
  );

  return (
    <Carte>
      <h2 className="mb-2 text-h3">{t('historique')}</h2>
      {historique.isPending && <SqueletteLignes />}
      {historique.error && <ErreurChargement erreur={historique.error} surNouvelEssai={historique.refetch} />}
      {lignes?.length === 0 && (
        <EtatVide icone={ClockCounterClockwiseIcon} titre={t('historiqueVide')} texte={t('historiqueVideTexte')} />
      )}
      {lignes && lignes.length > 0 && (
        <>
          <ul className="tablette:hidden">
            {lignes.map(({ modification, date, texte, auteurs, etiquette, restaurable }) => (
              <li
                key={modification.idModification}
                className="flex min-h-15 items-center gap-2 border-b border-divider py-2.5 last:border-b-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-body-small font-semibold break-words">{texte}</p>
                  <p className="text-caption font-medium text-text-2">
                    {sections(modification.section)} · {date}
                  </p>
                  <p className="text-caption font-medium text-text-2">{auteurs}</p>
                  {etiquette}
                </div>
                {restaurable && restaurer(modification)}
              </li>
            ))}
          </ul>
          <table className="hidden w-full text-left text-body-small tablette:table">
            <thead>
              <tr className="border-b border-divider text-overline text-text-2 uppercase">
                <th className="px-3 py-2.5">{t('colonnes.date')}</th>
                <th className="hidden px-3 py-2.5 bureau:table-cell">{t('colonnes.section')}</th>
                <th className="px-3 py-2.5">{t('colonnes.modification')}</th>
                <th className="px-3 py-2.5">{t('colonnes.par')}</th>
                <th>
                  <span className="sr-only">{commun('actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {lignes.map(({ modification, date, texte, auteurs, etiquette, restaurable }) => (
                <tr key={modification.idModification} className="border-b border-divider last:border-b-0">
                  <td className="px-3 py-2.5 whitespace-nowrap text-text-2">{date}</td>
                  <td className="hidden px-3 py-2.5 text-text-2 bureau:table-cell">{sections(modification.section)}</td>
                  <td className="px-3 py-2.5 font-semibold">
                    <span className="line-clamp-2 break-words">{texte}</span>
                    {etiquette}
                  </td>
                  <td className="px-3 py-2.5 text-text-2">{auteurs}</td>
                  <td className="text-right">{restaurable && restaurer(modification)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {historique.hasNextPage && (
        <div className="mt-4 text-center">
          <Bouton
            variante="secondaire"
            taille="compact"
            chargement={historique.isFetchingNextPage}
            onClick={() => void historique.fetchNextPage()}
          >
            {t('plus')}
          </Bouton>
        </div>
      )}
    </Carte>
  );
}

/** Permissions dont une au moins permet de changer un réglage. */
const PERMISSIONS = [
  'configuration.fraisLimites',
  'configuration.paysReseaux',
  'configuration.generaux',
  'croissance.parrainage',
  'finance.moyensPaiement',
];
