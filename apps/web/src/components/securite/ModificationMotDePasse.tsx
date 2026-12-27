'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormulaireNouveauMotDePasse } from '@/components/auth/FormulaireNouveauMotDePasse';
import { Bouton } from '@/components/ui/Bouton';
import { ChampMotDePasse } from '@/components/ui/ChampMotDePasse';
import { Feuille } from '@/components/ui/Feuille';
import type { Espace } from '@/config/espaces';
import { servicesSecurite } from '@/lib/api/services';

export function ModificationMotDePasse({ espace, surSucces }: { espace: Espace; surSucces: () => void }) {
  const t = useTranslations('securite');
  const motDePasse = useTranslations('motDePasse');
  const commun = useTranslations('commun');
  const requetes = useQueryClient();
  const [ouverte, setOuverte] = useState(false);
  const [actuel, setActuel] = useState('');
  const fermer = () => {
    setOuverte(false);
    setActuel('');
  };

  const enregistrer = async (nouveauMotDePasse: string) => {
    await servicesSecurite[espace].changerMotDePasse({ motDePasseActuel: actuel, nouveauMotDePasse });
    fermer();
    surSucces();
    await requetes.invalidateQueries({ queryKey: ['securite', espace] });
    await requetes.invalidateQueries({ queryKey: ['sessions', espace] });
  };

  return (
    <>
      <Bouton
        variante="secondaire"
        taille="compact"
        onClick={() => setOuverte(true)}
        aria-label={t('titreMotDePasse')}
      >
        {t('modifier')}
      </Bouton>
      <Feuille ouverte={ouverte} surFermeture={fermer} titre={t('titreMotDePasse')}>
        {ouverte && (
          <FormulaireNouveauMotDePasse
            espace={espace}
            libelleChamp={motDePasse('nouveau')}
            libelleEnvoi={commun('enregistrer')}
            surEnvoi={enregistrer}
            avant={
              <ChampMotDePasse
                libelle={motDePasse('actuel')}
                value={actuel}
                onChange={({ target }) => setActuel(target.value)}
                autoComplete="current-password"
              />
            }
            apres={<p className="text-center text-caption text-text-3">{t('noteMotDePasse')}</p>}
          />
        )}
      </Feuille>
    </>
  );
}
