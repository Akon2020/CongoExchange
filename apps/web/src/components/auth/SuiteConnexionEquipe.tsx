'use client';

import { LockKeyIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { useState } from 'react';
import { CodesSecours } from '@/components/securite/CodesSecours';
import { LiaisonTotp } from '@/components/securite/LiaisonTotp';
import { Etiquette } from '@/components/ui/Etiquette';
import { lireSuite } from '@/config/espaces';
import { useAllerA } from '@/hooks/useAdresse';
import { api, lire } from '@/lib/api/navigateur';
import type { components } from '@/lib/api/schema';
import { THEMES_PROFIL } from '@/lib/themes';
import { TitreAuth } from './elements';
import { EtapeTotp } from './EtapeTotp';

export type ResultatEquipe = components['schemas']['ResultatConnexionEquipe'];

/** Après le mot de passe : code de l'application, ou activation obligatoire à la première connexion. */
export function SuiteConnexionEquipe({ initial }: { initial: Exclude<ResultatEquipe, { etape: 'terminee' }> }) {
  const t = useTranslations('admin.rejoindre');
  const securite = useTranslations('securite');
  const allerA = useAllerA();
  const { setTheme } = useTheme();
  const [codes, setCodes] = useState<string[] | null>(null);

  const entrer = () => allerA(lireSuite(window.location.search, 'equipe'));
  const suivre = async (resultat: ResultatEquipe) => {
    if (resultat.etape !== 'terminee') return;
    // Le thème enregistré suit le membre sur chaque poste ; « Système » laisse le choix de ce poste.
    const profil = await lire(api.equipe.GET('/v1/equipe/moi')).catch(() => null);
    if (profil && profil.theme !== 'systeme') setTheme(THEMES_PROFIL[profil.theme]);
    if (resultat.codesSecours) setCodes(resultat.codesSecours);
    else entrer();
  };

  if (codes) {
    return (
      <>
        <TitreAuth titre={securite('codes.succes')} />
        <CodesSecours codes={codes} libelleFin={t('acceder')} surFin={entrer} />
      </>
    );
  }
  const { jetonEtape } = initial;
  if (initial.etape === 'totp') {
    return (
      <EtapeTotp
        surCode={async (code) =>
          suivre(await lire(api.equipe.POST('/v1/equipe/auth/connexion/validation', { body: { jetonEtape, code } })))
        }
      />
    );
  }
  const { preparation } = initial;
  return (
    <>
      <div className="mb-4">
        <Etiquette ton="primary" icone={LockKeyIcon}>
          {t('etape')}
        </Etiquette>
      </div>
      <TitreAuth titre={t('titreActivation')} texte={t('texteActivation')} />
      <LiaisonTotp
        etroit
        preparation={preparation}
        libelleEnvoi={t('activer')}
        surCode={async (code) => {
          const body = { jetonEtape, jetonActivation: preparation.jetonActivation, code };
          await suivre(await lire(api.equipe.POST('/v1/equipe/auth/totp/activation', { body })));
        }}
      />
    </>
  );
}
