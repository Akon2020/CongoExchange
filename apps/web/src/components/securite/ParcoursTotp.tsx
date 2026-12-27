'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Bandeau } from '@/components/ui/Bandeau';
import { LienBouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Progression } from '@/components/ui/Etats';
import type { Espace } from '@/config/espaces';
import { useRouter } from '@/i18n/navigation';
import { servicesSecurite, type PreparationTotp } from '@/lib/api/services';
import { CodesSecours } from './CodesSecours';
import { ConfirmationIdentite } from './ConfirmationIdentite';
import { LiaisonTotp } from './LiaisonTotp';

const ETAPES = ['confirmation', 'liaison', 'codes'] as const;

interface Props {
  espace: Espace;
  /** Vrai si une application est déjà active et va être remplacée. */
  estActive: boolean;
  retour: string;
}

/** Trois étapes : confirmer son identité, lier l'application, garder les codes de secours. */
export function ParcoursTotp({ espace, estActive, retour }: Props) {
  const t = useTranslations('securite');
  const inscription = useTranslations('authentification.inscription');
  const commun = useTranslations('commun');
  const routeur = useRouter();
  const requetes = useQueryClient();
  // Figé à l'ouverture : l'état change pendant le parcours, dès l'activation.
  const [avecCode] = useState(estActive);
  const [preparation, setPreparation] = useState<PreparationTotp | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const services = servicesSecurite[espace];
  const position = codes ? 2 : preparation ? 1 : 0;

  const activer = async (code: string) => {
    if (!preparation) return;
    const { jetonActivation } = preparation;
    setCodes((await services.activerTotp({ jetonActivation, code })).codesSecours);
    await requetes.invalidateQueries({ queryKey: ['securite', espace] });
    await requetes.invalidateQueries({ queryKey: ['sessions', espace] });
  };
  const annulation = (
    <LienBouton href={retour} variante="secondaire">
      {commun('annuler')}
    </LienBouton>
  );

  return (
    <Carte className="mx-auto max-w-190">
      <div className="mb-6">
        <Progression
          etape={position + 1}
          total={ETAPES.length}
          libelle={inscription('etape', { etape: position + 1, total: ETAPES.length })}
          nomEtape={t(`etapesTotp.${ETAPES[position] ?? 'confirmation'}`)}
        />
      </div>
      {!preparation && (
        <ConfirmationIdentite
          avecCode={avecCode}
          libelleEnvoi={commun('continuer')}
          surConfirmation={async (confirmation) => setPreparation(await services.preparerTotp(confirmation))}
          annulation={annulation}
        />
      )}
      {preparation && !codes && (
        <LiaisonTotp
          preparation={preparation}
          libelleEnvoi={t('liaison.activer')}
          surCode={activer}
          annulation={annulation}
        />
      )}
      {codes && (
        <div className="flex flex-col gap-4">
          <Bandeau ton="succes">{t('codes.succes')}</Bandeau>
          <CodesSecours codes={codes} surFin={() => routeur.push(retour)} />
        </div>
      )}
    </Carte>
  );
}
