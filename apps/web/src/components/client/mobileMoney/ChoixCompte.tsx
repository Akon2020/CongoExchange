'use client';

import { PlusIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Squelette } from '@/components/ui/Etats';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { useComptesMobileMoney } from '@/hooks/useEchange';
import type { CompteMobileMoney } from '@/lib/api/services';
import { AjoutCompte, usePaysDuCompte } from './AjoutCompte';

/** Compte choisi, ou celui par défaut tant que rien n'est choisi. */
export function useCompteChoisi() {
  const { data } = useComptesMobileMoney();
  const [idChoisi, choisir] = useState<string>();
  const disponibles = data?.filter(({ estDisponible }) => estDisponible) ?? [];
  const compte = disponibles.find(({ idCompteMobileMoney }) => idCompteMobileMoney === idChoisi) ?? disponibles[0];
  return { compte, choisir };
}

interface Props {
  libelle: string;
  compte?: CompteMobileMoney;
  surChoix: (idCompte: string) => void;
}

const CARTE = 'flex min-h-16 items-center gap-3 rounded-md border px-3.5 py-2.5 text-left transition';

/** Comptes du client, puis les opérateurs de son pays où il n'a pas encore de numéro. */
export function ChoixCompte({ libelle, compte, surChoix }: Props) {
  const t = useTranslations('client.mobileMoney');
  const { data: comptes, error, refetch } = useComptesMobileMoney();
  const pays = usePaysDuCompte();
  const [ajout, setAjout] = useState<string>();
  if (error) return <ErreurChargement erreur={error} surNouvelEssai={refetch} />;
  if (!comptes || !pays) return <Squelette className="h-16 rounded-md" />;
  const sansCompte = pays.operateurs.filter(({ code }) => !comptes.some(({ operateur }) => operateur.code === code));
  return (
    <fieldset>
      <legend className="mb-2 text-label text-text-2">{libelle}</legend>
      <div className="grid gap-2.5 tablette:grid-cols-2 bureau:grid-cols-3">
        {comptes.map(({ idCompteMobileMoney, operateur, numeroMasque, estDisponible }) => (
          <label
            key={idCompteMobileMoney}
            className={clsx(
              CARTE,
              'has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2',
              estDisponible ? 'cursor-pointer' : 'opacity-60',
            )}
          >
            <PastilleOperateur nom={operateur.nom} couleur={operateur.couleurMarque} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body-small font-semibold">{operateur.nom}</span>
              <span className="block truncate text-caption font-normal text-text-2">
                {estDisponible ? numeroMasque : t('indisponible')}
              </span>
            </span>
            <input
              type="radio"
              name="compteMobileMoney"
              checked={idCompteMobileMoney === compte?.idCompteMobileMoney}
              disabled={!estDisponible}
              onChange={() => surChoix(idCompteMobileMoney)}
              className="size-5 shrink-0 appearance-none rounded-full border-2 border-text-3 transition checked:border-6 checked:border-primary"
            />
          </label>
        ))}
        {sansCompte.map(({ code, nom, couleurMarque }) => (
          <button
            key={code}
            type="button"
            onClick={() => setAjout(code)}
            className={clsx(CARTE, 'hover:border-primary')}
          >
            <PastilleOperateur nom={nom} couleur={couleurMarque} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body-small font-semibold">{nom}</span>
              <span className="block truncate text-caption font-normal text-text-2">{t('ajouterNumero')}</span>
            </span>
            <PlusIcon className="size-5 shrink-0 text-text-2" aria-hidden />
          </button>
        ))}
      </div>
      {comptes.length === 0 && sansCompte.length === 0 && (
        <p className="text-body-small text-text-2">{t('aucunOperateur')}</p>
      )}
      <AjoutCompte
        ouverte={ajout !== undefined}
        surFermeture={() => setAjout(undefined)}
        operateur={ajout}
        surAjout={({ idCompteMobileMoney }) => surChoix(idCompteMobileMoney)}
      />
    </fieldset>
  );
}
