'use client';

import {
  CaretRightIcon,
  CheckIcon,
  GiftIcon,
  HourglassMediumIcon,
  IdentificationCardIcon,
  ShoppingCartIcon,
  WalletIcon,
} from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useFormatter, useLocale, useNow, useTranslations } from 'next-intl';
import { EnTeteClient } from '@/components/client/EnTeteClient';
import { ListeMarches } from '@/components/client/marches/ListeMarches';
import { ActiviteRecente, NOMBRE_RECENTES } from '@/components/client/operations/ActiviteRecente';
import { lienOperation } from '@/components/client/operations/textes';
import { ResumeActifs } from '@/components/client/portefeuille/Actifs';
import { CarteSolde } from '@/components/client/portefeuille/CarteSolde';
import { GainsParrainage } from '@/components/client/portefeuille/elements';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { LienBouton } from '@/components/ui/Bouton';
import { Carte, EnTeteCarte } from '@/components/ui/Carte';
import { EtatVide, Squelette, SqueletteLignes } from '@/components/ui/Etats';
import { useAchatEnAttente, useMarches, useOperationsRecentes, usePortefeuille } from '@/hooks/useActifs';
import { useCompte, useParametresPublics } from '@/hooks/useDonnees';
import { Link } from '@/i18n/navigation';
import type { Compte, Operation } from '@/lib/api/services';
import { formaterMontant } from '@/lib/format';

export function TableauDeBord() {
  const t = useTranslations('client.tableau');
  const compte = useCompte();
  const portefeuille = usePortefeuille();
  const recentes = useOperationsRecentes(NOMBRE_RECENTES);
  // Un client sans solde ni opération voit par où commencer.
  const estNouveau =
    recentes.data?.total === 0 &&
    portefeuille.data?.actifs.every(({ disponible, enAttente }) => disponible === '0' && enAttente === '0') === true;
  const prenom = compte.data?.prenom;

  return (
    <>
      <EnTeteClient
        titre={prenom ? t(estNouveau ? 'bienvenue' : 'bonjour', { prenom }) : t('titre')}
      />
      <main id={ID_CONTENU} className="flex flex-col gap-4 px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <AchatEnAttente />
        <div className="grid items-start gap-4 bureau:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            {portefeuille.data && <CarteSolde portefeuille={portefeuille.data} />}
            {!portefeuille.data && portefeuille.error && (
              <Carte>
                <ErreurChargement erreur={portefeuille.error} surNouvelEssai={portefeuille.refetch} />
              </Carte>
            )}
            {!portefeuille.data && !portefeuille.error && <Squelette className="h-60 rounded-xl" />}
            {estNouveau ? <PortefeuilleVide /> : <ApercuMarches />}
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            {estNouveau && compte.data ? (
              <PourDemarrer compte={compte.data} />
            ) : (
              <>
                {portefeuille.data && (
                  <>
                    <GainsParrainage gains={portefeuille.data.gainsParrainage} />
                    <ResumeActifs portefeuille={portefeuille.data} />
                  </>
                )}
                <ActiviteRecente />
              </>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

function AchatEnAttente() {
  const { data: achat } = useAchatEnAttente();
  return achat && <RappelAchat achat={achat} />;
}

function RappelAchat({ achat }: { achat: Operation }) {
  const t = useTranslations('client.tableau.attente');
  const langue = useLocale();
  const format = useFormatter();
  const maintenant = useNow({ updateInterval: 30_000 });
  if (!achat.codeDevise) return null;
  const expiration = achat.dateExpiration && new Date(achat.dateExpiration);
  // Passé ce délai, il ne faut plus payer : l'API va annuler l'achat.
  if (expiration && expiration <= maintenant) return null;
  const details = [
    t('montant', { montant: formaterMontant(achat.montantTotal, achat.codeDevise, langue), moyen: achat.tiers ?? '' }),
    expiration && t('expire', { delai: format.relativeTime(expiration, maintenant) }),
  ];
  return (
    <section className="flex items-center gap-3 rounded-lg bg-warning-soft p-3 pr-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-md bg-warning text-surface">
        <HourglassMediumIcon className="size-5.5" weight="fill" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-body-small font-semibold">{t('titre')}</h2>
        <p className="text-caption font-normal text-text-2">{details.filter(Boolean).join(' · ')}</p>
      </div>
      <LienBouton href={lienOperation(achat.reference)} taille="compact" className="rounded-full">
        {t('payer')}
      </LienBouton>
    </section>
  );
}

function ApercuMarches() {
  const t = useTranslations('client.navigation');
  const { data, error, refetch } = useMarches();
  return (
    <Carte>
      <EnTeteCarte titre={t('marches')} lien="/marches" />
      {data && <ListeMarches marches={data.slice(0, 5)} resume />}
      {!data && error && <ErreurChargement erreur={error} surNouvelEssai={refetch} />}
      {!data && !error && <SqueletteLignes nombre={5} />}
    </Carte>
  );
}

function PortefeuilleVide() {
  const t = useTranslations('client.tableau.vide');
  const actions = useTranslations('client.actions');
  return (
    <Carte>
      <EtatVide
        icone={WalletIcon}
        titre={t('titre')}
        texte={t('texte')}
        action={
          <div className="flex flex-wrap justify-center gap-2.5">
            <LienBouton href="/acheter?crypto=USDT">{t('acheter')}</LienBouton>
            <LienBouton href="/deposer" variante="secondaire">
              {actions('deposer')}
            </LienBouton>
          </div>
        }
      />
    </Carte>
  );
}

function PourDemarrer({ compte }: { compte: Compte }) {
  const t = useTranslations('client.tableau.demarrer');
  const langue = useLocale();
  const { data: parametres } = useParametresPublics();
  const montant = (cle: string) => {
    const valeur = parametres?.[cle];
    return typeof valeur === 'string' ? formaterMontant(valeur, 'USD', langue, valeur.includes('.') ? 2 : 0) : null;
  };
  const minimum = montant('limites.achat.minimum');
  const gain = montant('parrainage.gainParInscription');
  const etapes = [
    {
      cle: 'identite',
      href: '/profil/identite',
      icone: IdentificationCardIcon,
      texte: t('identite.texte'),
      faite: compte.niveauVerification > 0,
    },
    {
      cle: 'achat',
      href: '/acheter?crypto=USDT',
      icone: ShoppingCartIcon,
      texte: minimum && t('achat.texte', { montant: minimum }),
      faite: false,
    },
    ...(parametres?.['parrainage.actif'] === true
      ? [
          {
            cle: 'parrainage' as const,
            href: '/parrainage',
            icone: GiftIcon,
            texte: gain && t('parrainage.texte', { montant: gain }),
            faite: false,
          },
        ]
      : []),
  ] as const;
  return (
    <Carte>
      <div className="mb-2 flex items-center justify-between gap-4">
        <h2 className="text-h3">{t('titre')}</h2>
        <p className="text-caption text-text-2">
          {t('avancement', { faites: etapes.filter(({ faite }) => faite).length, total: etapes.length })}
        </p>
      </div>
      <ul>
        {etapes.map(({ cle, href, icone: Icone, texte, faite }) => (
          <li key={cle} className="border-b border-divider last:border-b-0">
            <Link href={href} className="flex min-h-16 items-center gap-3 py-2.5">
              <span
                className={clsx(
                  'grid size-10 shrink-0 place-items-center rounded-sm',
                  faite ? 'bg-success-soft text-success' : 'bg-primary-soft text-primary-text',
                )}
              >
                {faite ? (
                  <CheckIcon className="size-5" weight="bold" aria-hidden />
                ) : (
                  <Icone className="size-5" aria-hidden />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body-small font-semibold">{t(`${cle}.titre`)}</span>
                <span className="block text-caption font-normal text-text-3">{faite ? t('faite') : texte}</span>
              </span>
              <CaretRightIcon className="size-4 shrink-0" weight="bold" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Carte>
  );
}
