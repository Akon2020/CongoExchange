'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { ZoneTexte } from '@/components/ui/Champ';
import { BoutonRadio } from '@/components/ui/Controles';
import type { Rejet } from '@/lib/api/services';

type Motif = Rejet['motif'];

/** Motifs utiles à chaque type d'opération, dans l'ordre de la maquette. */
export const MOTIFS = {
  achat: ['paiementNonRecu', 'montantDifferent', 'numeroDifferent', 'preuveIllisible', 'autre'],
  achatAdresse: [
    'paiementNonRecu',
    'montantDifferent',
    'numeroDifferent',
    'preuveIllisible',
    'adresseRefusee',
    'autre',
  ],
  vente: ['cryptosNonRecues', 'montantDifferent', 'nomDifferent', 'autre'],
  ventePortefeuille: ['nomDifferent', 'autre'],
  retrait: ['adresseRefusee', 'autre'],
} satisfies Record<string, Motif[]>;

interface Props {
  motifs: readonly Motif[];
  /** Ce que le rejet change pour le client. */
  consequence: string;
  enCours: boolean;
  erreur?: string;
  surFermeture: () => void;
  surEnvoi: (rejet: Rejet) => void;
}

const MESSAGE_MINIMUM = 3;

/** Motif et message d'un refus, montrés au client. */
export function FormulaireRejet({ motifs, consequence, enCours, erreur, surFermeture, surEnvoi }: Props) {
  const t = useTranslations('admin.operations.rejet');
  const commun = useTranslations('commun');
  const [motif, setMotif] = useState<Motif | undefined>(motifs.length === 1 ? motifs[0] : undefined);
  const [saisie, setSaisie] = useState('');
  const [refuse, setRefuse] = useState(false);
  const message = saisie.trim();
  const messageManque =
    motif === 'autre' ? message.length < MESSAGE_MINIMUM : message.length > 0 && message.length < MESSAGE_MINIMUM;

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(evenement) => {
        evenement.preventDefault();
        if (motif && !messageManque) surEnvoi({ motif, message: message || undefined });
        else setRefuse(true);
      }}
    >
      {erreur && <Bandeau ton="erreur">{erreur}</Bandeau>}
      <p className="text-body-small text-text-2">{consequence}</p>
      {motifs.length > 1 && (
        <fieldset className="flex flex-col gap-2.5">
          <legend className="sr-only">{t('motif')}</legend>
          {motifs.map((code) => (
            <div
              key={code}
              className="rounded-md border px-4 transition has-checked:border-danger has-checked:bg-danger-soft"
            >
              <BoutonRadio
                name="motif"
                ton="danger"
                value={code}
                checked={motif === code}
                onChange={() => setMotif(code)}
              >
                {t(`motifs.${code}`)}
              </BoutonRadio>
            </div>
          ))}
          {refuse && !motif && (
            <p role="alert" className="text-caption text-danger">
              {t('motifRequis')}
            </p>
          )}
        </fieldset>
      )}
      <ZoneTexte
        libelle={t('message')}
        placeholder={t('messageExemple')}
        rows={3}
        maxLength={255}
        value={saisie}
        onChange={({ target }) => setSaisie(target.value)}
        erreur={refuse && messageManque ? t(motif === 'autre' ? 'messageRequis' : 'messageCourt') : undefined}
      />
      <div className="flex flex-col-reverse gap-2.5 tablette:flex-row tablette:justify-end">
        <Bouton variante="contour" onClick={surFermeture}>
          {commun('annuler')}
        </Bouton>
        <Bouton type="submit" variante="danger" chargement={enCours}>
          {t('confirmer')}
        </Bouton>
      </div>
    </form>
  );
}
