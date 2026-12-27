'use client';

import { useTranslations } from 'next-intl';
import { Carte } from '@/components/ui/Carte';
import { useDevises, useParametres } from '@/hooks/useConfiguration';
import type { Parametre } from '@/lib/api/services';
import { LigneReglage } from './ChampReglage';
import { AttenteDonnees, EcranReglages } from './EcranReglages';
import { reglageParametre, type Forme } from './reglages';
import { useOptions } from './textes';

/** Cartes de l'écran, en deux colonnes. Un nouveau paramètre d'un de ces groupes s'affiche de lui-même. */
const COLONNES = [
  [
    { titre: 'maintenance', groupes: ['maintenance'] },
    { titre: 'sessions', groupes: ['sessions'] },
  ],
  [
    { titre: 'assistance', groupes: ['assistance'] },
    { titre: 'affichage', groupes: ['affichage'] },
    { titre: 'autres', groupes: ['kyc', 'donnees', 'equipe'] },
  ],
] as const;

export function ParametresGeneraux() {
  const parametres = useParametres();
  const devises = useDevises();
  const { langues, themes } = useOptions();
  if (!parametres.data || !devises.data) return <AttenteDonnees lectures={[parametres, devises]} />;

  const options: Record<string, Forme['options']> = {
    'affichage.langueDefaut': langues,
    'affichage.themeDefaut': themes,
    'affichage.deviseDefaut': devises.data
      .filter(({ estActive }) => estActive)
      .map(({ code, symbole }) => ({ valeur: code, libelle: `${code} (${symbole})` })),
  };
  return (
    <EcranReglages>
      <div className="grid items-start gap-4 tablette:gap-5 bureau:grid-cols-2">
        {COLONNES.map((cartes) => (
          <div key={cartes[0].titre} className="flex min-w-0 flex-col gap-4 tablette:gap-5">
            {cartes.map(({ titre, groupes }) => (
              <CarteParametres
                key={titre}
                titre={titre}
                options={options}
                parametres={parametres.data.filter(({ groupe }) => (groupes as readonly string[]).includes(groupe))}
              />
            ))}
          </div>
        ))}
      </div>
    </EcranReglages>
  );
}

interface PropsCarte {
  titre: (typeof COLONNES)[number][number]['titre'];
  parametres: Parametre[];
  options: Record<string, Forme['options']>;
}

function CarteParametres({ titre, parametres, options }: PropsCarte) {
  const t = useTranslations('configuration.parametresGeneraux');
  return (
    <Carte>
      <h2 className="mb-2.5 text-h3">{t(titre)}</h2>
      {parametres.map((parametre) => (
        <LigneReglage key={parametre.cle} reglage={reglageParametre(parametre, options[parametre.cle])} />
      ))}
    </Carte>
  );
}
