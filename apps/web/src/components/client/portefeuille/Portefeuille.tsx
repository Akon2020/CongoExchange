'use client';

import {
  ArrowLineDownIcon,
  ArrowLineUpIcon,
  ArrowsLeftRightIcon,
  PaperPlaneTiltIcon,
  ShoppingCartIcon,
} from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { ActiviteRecente } from '@/components/client/operations/ActiviteRecente';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Carte } from '@/components/ui/Carte';
import { SqueletteLignes } from '@/components/ui/Etats';
import { usePortefeuille } from '@/hooks/useActifs';
import type { Portefeuille as Donnees } from '@/lib/api/services';
import { TableauActifs } from './Actifs';
import { ActionRonde, BoutonMasquer, ChoixDevise, Equivalent, GainsParrainage, ValeurTotale } from './elements';

const ACTIONS = [
  { cle: 'deposer', href: '/deposer', icone: ArrowLineDownIcon },
  { cle: 'retirer', href: '/retirer', icone: ArrowLineUpIcon },
  { cle: 'envoyer', href: '/envoyer', icone: PaperPlaneTiltIcon },
  { cle: 'convertir', href: '/convertir', icone: ArrowsLeftRightIcon },
  { cle: 'acheter', href: '/acheter', icone: ShoppingCartIcon },
] as const;

export function Portefeuille() {
  const { data, error, refetch } = usePortefeuille();
  if (!data) {
    return (
      <Carte>
        {error ? <ErreurChargement erreur={error} surNouvelEssai={refetch} /> : <SqueletteLignes nombre={6} />}
      </Carte>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Valeur portefeuille={data} />
      <div className="grid items-start gap-4 bureau:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <TableauActifs portefeuille={data} />
        <div className="flex min-w-0 flex-col gap-4">
          <GainsParrainage gains={data.gainsParrainage} />
          <ActiviteRecente />
        </div>
      </div>
    </div>
  );
}

function Valeur({ portefeuille }: { portefeuille: Donnees }) {
  const t = useTranslations('client.portefeuille');
  const actions = useTranslations('client.actions');
  return (
    <Carte className="flex flex-wrap items-center justify-between gap-6">
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-body-small text-text-2">
          {t('valeurTotale')}
          <BoutonMasquer />
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <ValeurTotale portefeuille={portefeuille} />
          <ChoixDevise codeDevise={portefeuille.codeDevise} />
        </div>
        <p className="mt-1 text-body-small text-text-2">
          <Equivalent portefeuille={portefeuille} />
        </p>
        {!portefeuille.estComplete && <p className="mt-1 text-caption text-text-2">{t('incomplet')}</p>}
      </div>
      <div className="flex w-full flex-wrap justify-center gap-x-6 gap-y-4 tablette:w-auto">
        {ACTIONS.map(({ cle, href, icone }, i) => (
          <ActionRonde
            key={cle}
            href={href}
            libelle={actions(cle)}
            icone={icone}
            style={i === 0 ? 'principal' : 'neutre'}
          />
        ))}
      </div>
    </Carte>
  );
}
