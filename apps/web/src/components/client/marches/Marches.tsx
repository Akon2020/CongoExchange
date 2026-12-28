'use client';

import { ChartLineUpIcon, ClockIcon, StarIcon } from '@phosphor-icons/react/ssr';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useState } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Carte } from '@/components/ui/Carte';
import { Puce } from '@/components/ui/Controles';
import { EtatVide, SqueletteLignes } from '@/components/ui/Etats';
import { useFavoris, useMarches } from '@/hooks/useActifs';
import type { Marche } from '@/lib/api/services';
import { CarteHausse, ListeMarches } from './ListeMarches';

const FILTRES = ['toutes', 'favoris', 'hausses', 'baisses'] as const;
type Filtre = (typeof FILTRES)[number];

const variation = ({ variation24h }: Marche) => Number(variation24h ?? 0);

export function Marches() {
  const t = useTranslations('client.marches');
  const [filtre, setFiltre] = useState<Filtre>('toutes');
  const marches = useMarches();
  const { favoris = [] } = useFavoris();

  const garder: Record<Filtre, (marche: Marche) => boolean> = {
    toutes: () => true,
    favoris: ({ symbole }) => favoris.includes(symbole),
    hausses: (marche) => variation(marche) > 0,
    baisses: (marche) => variation(marche) < 0,
  };
  const visibles = marches.data?.filter(garder[filtre]);
  const enTete = marches.data
    ?.filter(({ prixUsd, variation24h }) => prixUsd !== null && variation24h !== null)
    .sort((a, b) => variation(b) - variation(a))
    .slice(0, 3);

  return (
    <div className="flex flex-col gap-4">
      {enTete && enTete.length > 0 && (
        <div className="hidden grid-cols-2 gap-4 tablette:grid bureau:grid-cols-3">
          {enTete.map((marche) => (
            <CarteHausse key={marche.symbole} marche={marche} />
          ))}
        </div>
      )}
      <Carte>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {FILTRES.map((nom) => (
            <Puce key={nom} active={nom === filtre} onClick={() => setFiltre(nom)}>
              {t(`filtres.${nom}`)}
            </Puce>
          ))}
          {marches.data && <DateCours marches={marches.data} />}
        </div>
        {marches.isPending && <SqueletteLignes nombre={6} />}
        {marches.error && !marches.data && (
          <ErreurChargement erreur={marches.error} surNouvelEssai={marches.refetch} />
        )}
        {visibles && visibles.length > 0 && <ListeMarches marches={visibles} />}
        {visibles?.length === 0 && (
          <EtatVide
            icone={filtre === 'favoris' ? StarIcon : ChartLineUpIcon}
            titre={t(filtre === 'favoris' ? 'vide.favoris' : 'vide.titre')}
            texte={t(filtre === 'favoris' ? 'vide.favorisTexte' : 'vide.texte')}
          />
        )}
      </Carte>
    </div>
  );
}

function DateCours({ marches }: { marches: Marche[] }) {
  const t = useTranslations('client.marches');
  const format = useFormatter();
  const maintenant = useNow({ updateInterval: 10_000 });
  const dates = marches.flatMap(({ dateCours }) => (dateCours ? [new Date(dateCours).getTime()] : []));
  if (dates.length === 0) return null;
  // Une horloge en retard sur celle de l'API ne doit pas annoncer un cours à venir.
  const date = Math.min(Math.max(...dates), maintenant.getTime());
  return (
    <p className="flex w-full items-center gap-1.5 text-caption text-text-2 tablette:ml-auto tablette:w-auto">
      <ClockIcon className="size-3.5" aria-hidden />
      {t('miseAJour', { delai: format.relativeTime(date, maintenant) })}
    </p>
  );
}
