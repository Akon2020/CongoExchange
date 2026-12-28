'use client';

import { GlobeHemisphereWestIcon, MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { SuiteListe } from '@/components/commun/SuiteListe';
import { ETATS_IDENTITE } from '@/components/identite/textes';
import { Avatar } from '@/components/ui/Avatar';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Puce } from '@/components/ui/Controles';
import { Drapeau } from '@/components/ui/Drapeau';
import { EtatVide, SqueletteLignes } from '@/components/ui/Etats';
import { Etiquette, type TonEtiquette } from '@/components/ui/Etiquette';
import { Filtre } from '@/components/ui/Filtre';
import { useClients, type FiltresClients } from '@/hooks/useClients';
import { useNomPays, usePays } from '@/hooks/useDonnees';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import type { EtatIdentite, LigneClient } from '@/lib/api/services';
import { formaterDecimal, formaterMontant } from '@/lib/format';

type Etat = NonNullable<FiltresClients['etat']>;
const ETATS: Etat[] = ['tous', 'verifies', 'enAttente', 'suspendus'];

export const TONS_COMPTE: Record<LigneClient['statut'], TonEtiquette> = {
  actif: 'success',
  suspendu: 'danger',
  ferme: 'muted',
};

export const lienClient = (idUtilisateur: string) => `/admin/clients/utilisateurs/${idUtilisateur}`;

export function ListeClients() {
  const t = useTranslations('admin.clients');
  const langue = useLocale();
  const nomPays = useNomPays();
  const { data: listePays } = usePays();
  const adresse = useSearchParams();
  const chemin = usePathname();
  const routeur = useRouter();

  const etat = ETATS.find((nom) => nom === adresse.get('etat')) ?? 'tous';
  const pays = /^[a-z]{2}$/.test(adresse.get('pays') ?? '') ? (adresse.get('pays') ?? '') : '';
  const recherche = (adresse.get('recherche') ?? '').trim().slice(0, 80);
  // L'API demande deux caractères au moins.
  const estTropCourte = recherche.length === 1;
  const estFiltree = etat !== 'tous' || pays !== '' || recherche !== '';
  const liste = useClients({
    etat,
    pays: pays || undefined,
    recherche: estTropCourte ? undefined : recherche || undefined,
    limite: 50,
  });
  const clients = liste.data?.pages.flatMap(({ donnees }) => donnees);
  const total = liste.data?.pages[0]?.total;

  function filtrer(changements: Record<string, string | undefined>) {
    const suite = new URLSearchParams(adresse);
    for (const [cle, valeur] of Object.entries(changements)) {
      if (valeur) suite.set(cle, valeur);
      else suite.delete(cle);
    }
    routeur.replace(suite.size > 0 ? `${chemin}?${suite}` : chemin, { scroll: false });
  }

  return (
    <Carte>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {ETATS.map((nom) => (
          <Puce
            key={nom}
            active={nom === etat}
            onClick={() => filtrer({ etat: nom === 'tous' ? undefined : nom })}
          >
            {nom === etat && total !== undefined
              ? t('compte', { nom: t(`filtres.${nom}`), nombre: formaterDecimal(String(total), langue) })
              : t(`filtres.${nom}`)}
          </Puce>
        ))}
        <div className="tablette:ml-auto">
          <Filtre
            surCarte
            icone={GlobeHemisphereWestIcon}
            aria-label={t('colonnes.pays')}
            value={pays}
            onChange={({ target }) => filtrer({ pays: target.value || undefined })}
          >
            <option value="">{t('tousPays')}</option>
            {listePays?.map((p) => (
              <option key={p.codeIso2} value={p.codeIso2}>
                {nomPays(p)}
              </option>
            ))}
          </Filtre>
        </div>
        {recherche && (
          <button
            type="button"
            onClick={() => filtrer({ recherche: undefined })}
            aria-label={t('retirerRecherche', { recherche })}
            className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-full bg-primary-soft px-4 text-label"
          >
            <span className="truncate">{recherche}</span>
            <XIcon className="size-3.5 shrink-0" weight="bold" aria-hidden />
          </button>
        )}
      </div>
      {estTropCourte && <p className="mb-3 text-body-small text-text-2">{t('rechercheCourte')}</p>}
      {liste.isPending && <SqueletteLignes nombre={6} />}
      {liste.error && !clients && <ErreurChargement erreur={liste.error} surNouvelEssai={liste.refetch} />}
      {clients?.length === 0 && (
        <EtatVide
          icone={MagnifyingGlassIcon}
          titre={t(estFiltree ? 'aucun.titre' : 'vide.titre')}
          texte={t(estFiltree ? 'aucun.texte' : 'vide.texte')}
          action={
            estFiltree && (
              <Bouton variante="secondaire" onClick={() => routeur.replace(chemin, { scroll: false })}>
                {t('aucun.effacer')}
              </Bouton>
            )
          }
        />
      )}
      {clients && clients.length > 0 && <Tableau clients={clients} />}
      <SuiteListe liste={liste} />
    </Carte>
  );
}

export function EtiquetteIdentite({ etat }: { etat: EtatIdentite }) {
  const t = useTranslations('identite.etats');
  return <Etiquette {...ETATS_IDENTITE[etat]}>{t(etat)}</Etiquette>;
}

function Tableau({ clients }: { clients: LigneClient[] }) {
  const t = useTranslations('admin.clients');
  const langue = useLocale();
  const nomPays = useNomPays();
  const volume = ({ volumeUsd }: LigneClient) => formaterMontant(volumeUsd, '$', langue);
  const nommer = ({ prenom, nom }: LigneClient) => `${prenom} ${nom}`;
  return (
    <>
      <ul className="tablette:hidden">
        {clients.map((client) => (
          <li key={client.idUtilisateur} className="border-b border-divider last:border-b-0">
            <Link href={lienClient(client.idUtilisateur)} className="flex min-h-16 items-center gap-3 py-2.5">
              <Avatar nom={nommer(client)} neutre />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body-small font-semibold">{nommer(client)}</span>
                <span className="block text-caption font-normal text-text-3">{nomPays(client.pays)}</span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <span className="text-body-small font-semibold whitespace-nowrap">{volume(client)}</span>
                {client.statut === 'actif' ? (
                  <EtiquetteIdentite etat={client.etatIdentite} />
                ) : (
                  <Etiquette ton={TONS_COMPTE[client.statut]}>{t(`statuts.${client.statut}`)}</Etiquette>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left text-body-small tablette:table">
        <thead>
          <tr className="border-b border-divider text-overline text-text-3 uppercase">
            <th className="px-2.5 py-2.5">{t('colonnes.client')}</th>
            <th className="hidden px-2.5 py-2.5 bureau:table-cell">{t('colonnes.pays')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.identite')}</th>
            <th className="px-2.5 py-2.5 text-right">{t('colonnes.volume')}</th>
            <th className="hidden px-2.5 py-2.5 text-right bureau:table-cell">{t('colonnes.ordres')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.compte')}</th>
          </tr>
        </thead>
        <tbody>
          {clients.map((client) => (
            <tr
              key={client.idUtilisateur}
              className="relative border-b border-divider transition last:border-b-0 hover:bg-surface-2"
            >
              <td className="px-2.5 py-3">
                {/* Le lien couvre toute la ligne. */}
                <Link
                  href={lienClient(client.idUtilisateur)}
                  className="flex items-center gap-3 after:absolute after:inset-0"
                >
                  <Avatar nom={nommer(client)} taille="petit" neutre />
                  <span className="min-w-0">
                    <span className="block font-semibold">{nommer(client)}</span>
                    <span className="block text-caption font-normal text-text-2">{client.emailMasque}</span>
                  </span>
                </Link>
              </td>
              <td className="hidden px-2.5 py-3 bureau:table-cell">
                <span className="flex items-center gap-2.5">
                  <Drapeau code={client.pays.codeIso2} />
                  {nomPays(client.pays)}
                </span>
              </td>
              <td className="px-2.5 py-3">
                <EtiquetteIdentite etat={client.etatIdentite} />
              </td>
              <td className="px-2.5 py-3 text-right font-bold whitespace-nowrap">{volume(client)}</td>
              <td className="hidden px-2.5 py-3 text-right bureau:table-cell">
                {formaterDecimal(String(client.nombreOrdres), langue)}
              </td>
              <td className="px-2.5 py-3">
                <Etiquette ton={TONS_COMPTE[client.statut]}>{t(`statuts.${client.statut}`)}</Etiquette>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
