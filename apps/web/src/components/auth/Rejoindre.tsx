'use client';

import { EnvelopeSimpleIcon, EnvelopeSimpleOpenIcon, LinkBreakIcon } from '@phosphor-icons/react/ssr';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Champ } from '@/components/ui/Champ';
import { SqueletteLignes } from '@/components/ui/Etats';
import { Etiquette } from '@/components/ui/Etiquette';
import { useJetonAdresse } from '@/hooks/useJetonAdresse';
import { ErreurApi } from '@/lib/api/erreurs';
import { api, lire } from '@/lib/api/navigateur';
import { CadreAuth } from './CadreAuth';
import { NoteAuth, TitreAuth } from './elements';
import { FormulaireNouveauMotDePasse } from './FormulaireNouveauMotDePasse';
import { SuiteConnexionEquipe, type ResultatEquipe } from './SuiteConnexionEquipe';

export function Rejoindre() {
  const t = useTranslations('admin.acces');
  return (
    <CadreAuth panneau={{ titre: t('panneauTitre'), texte: t('panneauAudit'), avecExemple: false }}>
      <Contenu />
    </CadreAuth>
  );
}

function Contenu() {
  const t = useTranslations('admin.rejoindre');
  const acces = useTranslations('admin.acces');
  const commun = useTranslations('commun');
  const jeton = useJetonAdresse();
  const [resultat, setResultat] = useState<ResultatEquipe | null>(null);
  const invitation = useQuery({
    queryKey: ['invitation', jeton],
    queryFn: () => lire(api.equipe.POST('/v1/equipe/auth/invitation', { body: { jeton: jeton ?? '' } })),
    enabled: Boolean(jeton),
    staleTime: Infinity,
  });

  if (resultat && resultat.etape !== 'terminee') return <SuiteConnexionEquipe initial={resultat} />;

  const { data, error } = invitation;
  const estInvalide = error instanceof ErreurApi && !error.estPassagere;
  if (jeton === null || estInvalide) {
    return (
      <div role="alert">
        <TitreAuth
          pastille={{ icone: LinkBreakIcon, ton: 'erreur' }}
          titre={t('invalide')}
          texte={t('invalideTexte')}
        />
      </div>
    );
  }
  if (error) return <ErreurChargement erreur={error} surNouvelEssai={invitation.refetch} />;
  if (!data) return <SqueletteLignes nombre={3} />;

  return (
    <>
      <div className="mb-4">
        <Etiquette ton="primary" icone={EnvelopeSimpleOpenIcon}>
          {t('invitation', { nom: data.nomInvitant })}
        </Etiquette>
      </div>
      <TitreAuth
        titre={t('titre')}
        texte={t.rich('texte', {
          role: data.nomRole,
          fort: (texte) => <strong className="font-semibold text-text">{texte}</strong>,
        })}
      />
      <FormulaireNouveauMotDePasse
        espace="equipe"
        email={data.email}
        libelleEnvoi={commun('continuer')}
        avant={<Champ libelle={acces('email')} icone={EnvelopeSimpleIcon} value={data.email} disabled />}
        surEnvoi={async (motDePasse) => {
          const body = { jeton: jeton ?? '', motDePasse };
          setResultat(await lire(api.equipe.POST('/v1/equipe/auth/invitation/acceptation', { body })));
        }}
        apres={<NoteAuth>{t('suite')}</NoteAuth>}
      />
    </>
  );
}
