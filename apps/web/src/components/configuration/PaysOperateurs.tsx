'use client';

import { MagnifyingGlassIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Carte } from '@/components/ui/Carte';
import { Drapeau } from '@/components/ui/Drapeau';
import { useDevises, usePaysGestion } from '@/hooks/useConfiguration';
import { useNomPays } from '@/hooks/useDonnees';
import type { DeviseGestion, PaysGestion } from '@/lib/api/services';
import { ChampReglage, LigneFixe, LigneReglage } from './ChampReglage';
import { AttenteDonnees, EcranReglages } from './EcranReglages';
import { OperateursPays } from './OperateursPays';
import { reglageChamp, uniteTaux } from './reglages';
import { useNommerChamp } from './textes';

const VISIBLES = 9;
const simplifier = (texte: string) => texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function PaysOperateurs() {
  const pays = usePaysGestion();
  const devises = useDevises();
  if (!pays.data || !devises.data) return <AttenteDonnees lectures={[pays, devises]} />;
  return (
    <EcranReglages>
      <Contenu pays={pays.data} devises={devises.data} />
    </EcranReglages>
  );
}

function Contenu({ pays, devises }: { pays: PaysGestion[]; devises: DeviseGestion[] }) {
  const [idPays, setIdPays] = useState(pays[0]?.idPays);
  const choisi = pays.find((p) => p.idPays === idPays);
  return (
    <div className="grid items-start gap-4 tablette:gap-5 bureau:grid-cols-[18.75rem_minmax(0,1fr)]">
      <ListePays pays={pays} idPays={idPays} surChoix={setIdPays} />
      {choisi && (
        <div className="flex min-w-0 flex-col gap-4 tablette:gap-5">
          <FichePays pays={choisi} devise={devises.find(({ code }) => code === choisi.codeDevise)} />
          <OperateursPays key={choisi.idPays} pays={choisi} />
        </div>
      )}
    </div>
  );
}

interface PropsListe {
  pays: PaysGestion[];
  idPays: string | undefined;
  surChoix: (idPays: string) => void;
}

function ListePays({ pays, idPays, surChoix }: PropsListe) {
  const t = useTranslations('configuration.paysOperateurs');
  const nommer = useNomPays();
  const [recherche, setRecherche] = useState('');
  const [tous, setTous] = useState(false);
  const trouves = pays.filter((p) => simplifier(nommer(p)).includes(simplifier(recherche.trim())));
  const affiches = tous || recherche ? trouves : trouves.slice(0, VISIBLES);
  const reste = trouves.length - affiches.length;

  return (
    <Carte>
      <h2 className="mb-3 text-h3">{t('pays', { nombre: pays.length })}</h2>
      <div className="relative mb-2.5">
        <MagnifyingGlassIcon className="absolute top-4.5 left-4 size-5 text-text-2" aria-hidden />
        <input
          type="search"
          value={recherche}
          onChange={({ target }) => setRecherche(target.value)}
          aria-label={t('rechercher')}
          placeholder={t('rechercher')}
          className="h-14 w-full rounded-md bg-surface-2 pr-4 pl-12 text-body placeholder:text-text-3"
        />
      </div>
      <ul>
        {affiches.map((p) => (
          <li
            key={p.idPays}
            className={clsx(
              'flex items-center gap-3 rounded-sm px-3',
              p.idPays === idPays ? 'bg-primary-soft' : 'hover:bg-surface-2',
            )}
          >
            <button
              type="button"
              aria-pressed={p.idPays === idPays}
              onClick={() => surChoix(p.idPays)}
              className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left text-body-small font-semibold"
            >
              <Drapeau code={p.codeIso2} />
              <span className="truncate">{nommer(p)}</span>
            </button>
            <ChampReglage
              reglage={reglageChamp('pays', p.idPays, 'estActif', t('paysActif', { pays: nommer(p) }), p.estActif)}
            />
          </li>
        ))}
      </ul>
      {trouves.length === 0 && <p className="px-3 py-4 text-body-small text-text-2">{t('aucunPays')}</p>}
      {reste > 0 && (
        <button
          type="button"
          onClick={() => setTous(true)}
          className="min-h-12 px-3 text-caption text-text-2 hover:underline bureau:min-h-10"
        >
          {t('autres', { nombre: reste })}
        </button>
      )}
    </Carte>
  );
}

function FichePays({ pays, devise }: { pays: PaysGestion; devise: DeviseGestion | undefined }) {
  const t = useTranslations('configuration.paysOperateurs');
  const nommerChamp = useNommerChamp();
  const nommer = useNomPays();
  const format = useFormatter();
  const { idPays, inscriptionsOuvertes, indicatifTelephonique } = pays;
  const champ = (cle: 'inscriptionsOuvertes' | 'indicatifTelephonique', valeur: unknown) =>
    reglageChamp('pays', idPays, cle, nommerChamp(cle), valeur);
  const symboles = devise && devise.code !== 'USD' ? `USD, ${devise.symbole}` : 'USD';
  const note = devise?.dateEffet
    ? t(devise.auteur ? 'tauxPar' : 'tauxLe', {
        date: format.dateTime(new Date(devise.dateEffet), { dateStyle: 'long', timeStyle: 'short' }),
        auteur: devise.auteur ?? '',
      })
    : null;

  return (
    <Carte>
      <h2 className="mb-2.5 flex items-center gap-3 text-h3">
        <Drapeau code={pays.codeIso2} />
        {nommer(pays)}
      </h2>
      <LigneReglage reglage={champ('inscriptionsOuvertes', inscriptionsOuvertes)} />
      <LigneReglage reglage={champ('indicatifTelephonique', indicatifTelephonique)} />
      <LigneFixe libelle={t('devises')} description={t('devisesTexte')}>
        <p className="flex h-12 items-center rounded-sm bg-surface-2 px-3 text-body-small font-bold text-text-2 bureau:h-10.5">
          {symboles}
        </p>
      </LigneFixe>
      {devise && devise.code !== 'USD' && (
        <LigneReglage
          note={note}
          reglage={reglageChamp(
            'devises',
            devise.idDevise,
            'unitesParUsd',
            t('taux'),
            devise.unitesParUsd,
            { unite: uniteTaux(devise), description: t('tauxTexte') },
          )}
        />
      )}
    </Carte>
  );
}
