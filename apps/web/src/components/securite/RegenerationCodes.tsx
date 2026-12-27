'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { CodesSecours } from '@/components/securite/CodesSecours';
import { Bouton } from '@/components/ui/Bouton';
import { Feuille } from '@/components/ui/Feuille';
import type { Espace } from '@/config/espaces';
import { servicesSecurite } from '@/lib/api/services';
import { ConfirmationIdentite } from './ConfirmationIdentite';

export function RegenerationCodes({ espace }: { espace: Espace }) {
  const t = useTranslations('client.profil.securite');
  const securite = useTranslations('securite.codes');
  const requetes = useQueryClient();
  const [ouverte, setOuverte] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const fermer = () => {
    setOuverte(false);
    setCodes(null);
  };

  return (
    <>
      <Bouton variante="secondaire" taille="compact" onClick={() => setOuverte(true)}>
        {t('regenerer')}
      </Bouton>
      <Feuille ouverte={ouverte} surFermeture={fermer} titre={securite('nouveaux')} large>
        {codes ? (
          <CodesSecours codes={codes} surFin={fermer} />
        ) : (
          ouverte && (
            <ConfirmationIdentite
              avecCode
              libelleEnvoi={t('regenerer')}
              surConfirmation={async (confirmation) => {
                setCodes((await servicesSecurite[espace].regenererCodes(confirmation)).codesSecours);
                await requetes.invalidateQueries({ queryKey: ['securite', espace] });
              }}
            />
          )
        )}
      </Feuille>
    </>
  );
}
