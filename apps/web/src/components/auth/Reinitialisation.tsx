'use client';

import { CheckCircleIcon, LinkBreakIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { LienBouton } from '@/components/ui/Bouton';
import { Squelette } from '@/components/ui/Etats';
import { ESPACES, type Espace } from '@/config/espaces';
import { useJetonAdresse } from '@/hooks/useJetonAdresse';
import { ErreurApi } from '@/lib/api/erreurs';
import { servicesReinitialisation } from '@/lib/api/services';
import { CadreAuth } from './CadreAuth';
import { NoteAuth, TitreAuth } from './elements';
import { FormulaireNouveauMotDePasse } from './FormulaireNouveauMotDePasse';

const PAGES_OUBLI = { client: '/mot-de-passe-oublie', equipe: '/admin/mot-de-passe-oublie' };

export function Reinitialisation({ espace }: { espace: Espace }) {
  const t = useTranslations('authentification');
  const admin = useTranslations('admin.acces');
  const estClient = espace === 'client';
  const panneau = estClient
    ? { titre: t('panneau.oubli.titre'), texte: t('panneau.reinitialisation.texte') }
    : { titre: admin('panneauTitre'), texte: admin('panneauAudit'), avecExemple: false };
  return (
    <CadreAuth panneau={panneau}>
      <Contenu espace={espace} />
    </CadreAuth>
  );
}

function Contenu({ espace }: { espace: Espace }) {
  const t = useTranslations('authentification');
  const commun = useTranslations('commun');
  const erreurs = useTranslations('erreursApi');
  const jeton = useJetonAdresse();
  const [etat, setEtat] = useState<'saisie' | 'lienInvalide' | 'succes'>('saisie');

  if (jeton === undefined) return <Squelette className="h-8 w-2/3" />;
  if (etat === 'succes') {
    return (
      <div role="status">
        <TitreAuth
          pastille={{ icone: CheckCircleIcon, ton: 'succes' }}
          titre={t('reinitialisation.titreSucces')}
          texte={t('reinitialisation.texteSucces')}
        />
        <LienBouton href={ESPACES[espace].connexion} className="w-full">
          {commun('seConnecter')}
        </LienBouton>
      </div>
    );
  }
  if (jeton === null || etat === 'lienInvalide') {
    return (
      <div role="alert">
        <TitreAuth
          pastille={{ icone: LinkBreakIcon, ton: 'erreur' }}
          titre={t('reinitialisation.lienInvalide')}
          texte={erreurs('LIEN_EXPIRE')}
        />
        <LienBouton href={PAGES_OUBLI[espace]} className="w-full">
          {t('reinitialisation.demanderLien')}
        </LienBouton>
      </div>
    );
  }

  const enregistrer = async (motDePasse: string) => {
    try {
      await servicesReinitialisation[espace].enregistrer({ jeton, motDePasse });
      setEtat('succes');
    } catch (erreur) {
      if (!(erreur instanceof ErreurApi) || erreur.code !== 'LIEN_EXPIRE') throw erreur;
      setEtat('lienInvalide');
    }
  };
  return (
    <>
      <TitreAuth titre={t('reinitialisation.titre')} texte={t('inscription.texteMotDePasse')} />
      <FormulaireNouveauMotDePasse
        espace={espace}
        libelleEnvoi={commun('enregistrer')}
        surEnvoi={enregistrer}
        apres={<NoteAuth>{t('reinitialisation.note')}</NoteAuth>}
      />
    </>
  );
}
