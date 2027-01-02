'use client';

import { SealCheckIcon, XIcon } from '@phosphor-icons/react/ssr';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { lienClient } from '@/components/admin/clients/ListeClients';
import { Avatar } from '@/components/ui/Avatar';
import { Carte } from '@/components/ui/Carte';
import { Etiquette } from '@/components/ui/Etiquette';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { usePays, usePermissions } from '@/hooks/useDonnees';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import type { LigneOrdre, Ordre } from '@/lib/api/services';
import { formaterAvecUnite, formaterDecimal, formaterMontant, formaterNumero } from '@/lib/format';

type Client = LigneOrdre['client'];

export const nommer = ({ prenom, nom }: Client) => `${prenom} ${nom}`;

export const ENTETE_TABLEAU = 'border-b border-divider text-overline text-text-3 uppercase';
export const LIGNE_TABLEAU = 'relative border-b border-divider transition last:border-b-0 hover:bg-surface-2';

export function CelluleClient({ client, detail }: { client: Client; detail?: string }) {
  return (
    <span className="flex items-center gap-3">
      <Avatar nom={nommer(client)} taille="petit" neutre />
      <span className="min-w-0">
        <span className="block font-semibold">{nommer(client)}</span>
        {detail && <span className="block text-caption font-normal text-text-3">{detail}</span>}
      </span>
    </span>
  );
}

/** Filtres gardés dans l'adresse : la page se recharge, se partage et se retrouve telle quelle. */
export function useFiltresAdresse() {
  const adresse = useSearchParams();
  const chemin = usePathname();
  const routeur = useRouter();
  const recherche = (adresse.get('recherche') ?? '').trim().slice(0, 128);
  return {
    lire: (cle: string) => adresse.get(cle) ?? '',
    recherche,
    // L'API demande deux caractères au moins.
    estTropCourte: recherche.length === 1,
    filtrer(changements: Record<string, string | undefined>) {
      const suite = new URLSearchParams(adresse);
      for (const [cle, valeur] of Object.entries(changements)) {
        if (valeur) suite.set(cle, valeur);
        else suite.delete(cle);
      }
      routeur.replace(suite.size > 0 ? `${chemin}?${suite}` : chemin, { scroll: false });
    },
    effacer: () => routeur.replace(chemin, { scroll: false }),
  };
}

export function RechercheActive({ recherche, surRetrait }: { recherche: string; surRetrait: () => void }) {
  const t = useTranslations('admin.operations');
  if (!recherche) return null;
  return (
    <button
      type="button"
      onClick={surRetrait}
      aria-label={t('retirerRecherche', { recherche })}
      className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-full bg-primary-soft px-4 text-label"
    >
      <span className="truncate">{recherche}</span>
      <XIcon className="size-3.5 shrink-0" weight="bold" aria-hidden />
    </button>
  );
}

/** Numéro complet, séparé de son indicatif si le pays est connu. */
export function useFormaterNumero() {
  const { data: pays } = usePays();
  return (numero: string) => {
    const indicatif = pays?.map((p) => p.indicatifTelephonique).find((debut) => numero.startsWith(debut));
    return indicatif ? formaterNumero(numero, indicatif) : numero;
  };
}

export function useDateHeure() {
  const format = useFormatter();
  return (iso: string) =>
    format.dateTime(new Date(iso), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function useLibelleFrais() {
  const t = useTranslations('admin.operations');
  const langue = useLocale();
  return ({ pourcentageFrais }: { pourcentageFrais: string }) =>
    t('frais', { pourcentage: `${formaterDecimal(pourcentageFrais, langue)}\u00a0%` });
}

export function EtiquetteVerifie({ client: { estVerifie } }: { client: Client }) {
  const t = useTranslations('admin.operations.client');
  return (
    <Etiquette ton={estVerifie ? 'success' : 'neutral'} icone={estVerifie ? SealCheckIcon : undefined}>
      {t(estVerifie ? 'verifiee' : 'nonVerifiee')}
    </Etiquette>
  );
}

/** Lignes sur le passé du client, pour juger une opération. */
export function LignesClient({ client, synthese }: Pick<Ordre, 'client' | 'synthese'>) {
  const t = useTranslations('admin.operations.client');
  const langue = useLocale();
  return (
    <>
      <LigneDetail libelle={t('identite')}>
        <EtiquetteVerifie client={client} />
      </LigneDetail>
      <LigneDetail libelle={t('termines')}>{formaterDecimal(String(synthese.ordresTermines), langue)}</LigneDetail>
      <LigneDetail libelle={t('annules')}>{formaterDecimal(String(synthese.ordresAnnules), langue)}</LigneDetail>
      <LigneDetail libelle={t('volume')}>{formaterMontant(synthese.volumeUsd, 'USD', langue)}</LigneDetail>
    </>
  );
}

export function CarteClient({ client, synthese }: Pick<Ordre, 'client' | 'synthese'>) {
  const t = useTranslations('admin.operations.client');
  const format = useFormatter();
  const { voir } = usePermissions();
  const depuis = format.dateTime(new Date(synthese.dateInscription), { month: 'long', year: 'numeric' });
  return (
    <Carte>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h3">{t('titre')}</h2>
        {voir('clients.voir') && (
          <Link
            href={lienClient(client.idUtilisateur)}
            aria-label={t('ouvrirFiche', { nom: nommer(client) })}
            className="grid min-h-12 place-items-center px-2 text-label text-primary-text"
          >
            {t('fiche')}
          </Link>
        )}
      </div>
      <div className="mt-1 mb-2 flex items-center gap-3">
        <Avatar nom={nommer(client)} neutre />
        <div className="min-w-0">
          <p className="text-body-small font-semibold break-words">{nommer(client)}</p>
          <p className="text-caption font-normal text-text-3">{t('depuis', { date: depuis })}</p>
        </div>
      </div>
      <dl>
        <LignesClient client={client} synthese={synthese} />
      </dl>
    </Carte>
  );
}

/** Crypto et réseau : `50,00 USDT`. */
export function useCrypto() {
  const langue = useLocale();
  return (valeur: string, unite: string) => formaterAvecUnite(valeur, unite, langue);
}

/** Adresse ou TXID, entier, à lire caractère par caractère. */
export const Code = ({ children }: { children: ReactNode }) => (
  <span className="font-mono text-caption break-all">{children}</span>
);
