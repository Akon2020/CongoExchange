'use client';

import { ArrowRightIcon, PencilSimpleIcon } from '@phosphor-icons/react/ssr';
import type { UseQueryResult } from '@tanstack/react-query';
import clsx from 'clsx';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { ZoneTexte } from '@/components/ui/Champ';
import { SqueletteLignes } from '@/components/ui/Etats';
import { Feuille } from '@/components/ui/Feuille';
import { useDemande } from '@/hooks/useConfiguration';
import { useAnnonceDemande, type Annonce } from './annonces';
import { LigneReglage } from './ChampReglage';
import { analyserSaisie, composerModifications, type Reglage } from './reglages';
import { useAfficherValeur, useMessageDemande } from './textes';
import { ContexteBrouillon, useBrouillon, useBrouillonPartage } from './useBrouillon';

/** Longueur d'un motif, comme l'API. */
export const estMotif = (motif: string) => motif.trim().length >= 3 && motif.trim().length <= 255;

/** Affiche le chargement ou l'erreur d'un écran qui attend plusieurs lectures. */
export function AttenteDonnees({ lectures }: { lectures: Pick<UseQueryResult, 'error' | 'refetch'>[] }) {
  const enErreur = lectures.filter(({ error }) => error);
  return (
    <Carte>
      {enErreur[0] ? (
        <ErreurChargement
          erreur={enErreur[0].error}
          surNouvelEssai={() => Promise.all(enErreur.map(({ refetch }) => refetch()))}
        />
      ) : (
        <SqueletteLignes nombre={6} />
      )}
    </Carte>
  );
}

/** Écran dont les réglages se modifient sur place, puis s'envoient ensemble avec un motif. */
export function EcranReglages({ children }: { children: ReactNode }) {
  const brouillon = useBrouillon();
  const [annonce, setAnnonce] = useState<Annonce>();
  const nombre = brouillon.entrees.length;

  useEffect(() => {
    if (nombre === 0) return;
    const retenir = (evenement: BeforeUnloadEvent) => evenement.preventDefault();
    window.addEventListener('beforeunload', retenir);
    return () => window.removeEventListener('beforeunload', retenir);
  }, [nombre]);

  return (
    <ContexteBrouillon value={brouillon}>
      {children}
      {nombre > 0 ? (
        <BarreModifications surAnnonce={setAnnonce} />
      ) : (
        annonce && <Bandeau ton={annonce.ton}>{annonce.texte}</Bandeau>
      )}
    </ContexteBrouillon>
  );
}

function BarreModifications({ surAnnonce }: { surAnnonce: (annonce: Annonce) => void }) {
  const t = useTranslations('configuration');
  const commun = useTranslations('commun');
  const { entrees, estValide, vider } = useBrouillonPartage();
  const [ouverte, setOuverte] = useState(false);
  const sensibles = entrees.filter(({ reglage }) => reglage.estSensible).length;
  const nature = sensibles === 0 ? 'simple' : sensibles === entrees.length ? 'sensible' : 'mixte';
  const action = sensibles > 0 ? t('soumettre') : commun('enregistrer');

  return (
    <>
      <div
        role="region"
        aria-label={t('barre')}
        className={clsx(
          'sticky bottom-4 z-10 flex flex-col gap-3 rounded-md p-3 pl-4 shadow-3 tablette:flex-row tablette:items-center',
          'bg-hero-gradient-3 text-on-brand',
        )}
      >
        <div className="flex flex-1 items-center gap-3.5">
          <PencilSimpleIcon className="size-5 shrink-0 text-primary" weight="fill" aria-hidden />
          <div>
            <p className="text-body-small font-bold">{t('nonEnregistrees', { nombre: entrees.length })}</p>
            <p className="text-caption font-normal text-white/75">
              {estValide ? t(`natures.${nature}`) : t('aCorriger')}
            </p>
          </div>
        </div>
        <div className="flex gap-2.5">
          <Bouton variante="contourNuit" taille="compact" onClick={vider}>
            {commun('annuler')}
          </Bouton>
          <Bouton
            taille="compact"
            className="disabled:bg-white/12 disabled:text-white/60"
            disabled={!estValide}
            onClick={() => setOuverte(true)}
          >
            {action}
          </Bouton>
        </div>
      </div>
      <Feuille ouverte={ouverte} surFermeture={() => setOuverte(false)} titre={t('confirmation')} large>
        {ouverte && <Confirmation action={action} surFermeture={() => setOuverte(false)} surAnnonce={surAnnonce} />}
      </Feuille>
    </>
  );
}

interface PropsConfirmation {
  action: string;
  surFermeture: () => void;
  surAnnonce: (annonce: Annonce) => void;
}

function Confirmation({ action, surFermeture, surAnnonce }: PropsConfirmation) {
  const langue = useLocale();
  const { entrees, vider } = useBrouillonPartage();
  const { afficher } = useAfficherValeur();
  const messageDemande = useMessageDemande();
  const annoncer = useAnnonceDemande();
  const demande = useDemande();

  return (
    <FormulaireMotif
      action={action}
      enCours={demande.isPending}
      erreur={demande.error ? messageDemande(demande.error, entrees.map(({ reglage }) => reglage)) : undefined}
      surFermeture={surFermeture}
      surEnvoi={(motif) =>
        demande.mutate(composerModifications(entrees, motif, langue), {
          onSuccess: (modifications) => {
            surAnnonce(annoncer(modifications));
            vider();
          },
        })
      }
    >
      <ul className="max-h-60 overflow-y-auto">
        {entrees.map(({ reglage, saisie }) => {
          const analyse = analyserSaisie(reglage, saisie, langue);
          return (
            <li key={reglage.id} className="border-b border-divider py-2.5 last:border-b-0">
              <p className="text-body-small font-semibold">{reglage.libelle}</p>
              <p className="flex flex-wrap items-center gap-x-2 text-body-small break-words text-text-2">
                <span className="min-w-0">{afficher(reglage.valeur, reglage)}</span>
                <ArrowRightIcon className="size-4 shrink-0" aria-hidden />
                <strong className="min-w-0 text-text">
                  {analyse.erreur === undefined && afficher(analyse.valeur, reglage)}
                </strong>
              </p>
            </li>
          );
        })}
      </ul>
    </FormulaireMotif>
  );
}

interface PropsMotif {
  action: string;
  /** Remplacent le nom et l'exemple du champ, quand le motif est lu par une autre personne. */
  libelle?: string;
  exemple?: string;
  danger?: boolean;
  enCours: boolean;
  erreur?: string;
  surFermeture: () => void;
  surEnvoi: (motif: string) => void;
  children?: ReactNode;
}

/** Contenu d'une fenêtre qui demande le motif d'une action, écrit dans le journal d'audit. */
export function FormulaireMotif({
  action,
  libelle,
  exemple,
  danger,
  enCours,
  erreur,
  surFermeture,
  surEnvoi,
  children,
}: PropsMotif) {
  const t = useTranslations('configuration');
  const commun = useTranslations('commun');
  const [motif, setMotif] = useState('');
  const [refuse, setRefuse] = useState(false);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(evenement) => {
        evenement.preventDefault();
        if (estMotif(motif)) surEnvoi(motif.trim());
        else setRefuse(true);
      }}
    >
      {erreur && <Bandeau ton="erreur">{erreur}</Bandeau>}
      {children}
      <ZoneTexte
        libelle={libelle ?? t('motif')}
        placeholder={exemple ?? t('motifAide')}
        value={motif}
        maxLength={255}
        onChange={({ target }) => setMotif(target.value)}
        erreur={refuse && !estMotif(motif) ? t('motifRequis') : undefined}
      />
      <div className="flex flex-col-reverse gap-2.5 tablette:flex-row tablette:justify-end">
        <Bouton variante="secondaire" onClick={surFermeture}>
          {commun('annuler')}
        </Bouton>
        <Bouton type="submit" variante={danger ? 'danger' : 'principal'} chargement={enCours}>
          {action}
        </Bouton>
      </div>
    </form>
  );
}

interface PropsFeuille {
  titre: string;
  ouverte: boolean;
  surFermeture: () => void;
  reglages: Reglage[];
  /** Texte affiché à la place de 0. */
  zero?: string;
  children?: ReactNode;
}

/** Sur mobile, les colonnes d'un tableau se modifient dans une feuille, avec le même brouillon. */
export function FeuilleReglages({ titre, ouverte, surFermeture, reglages, zero, children }: PropsFeuille) {
  const t = useTranslations('configuration');
  return (
    <Feuille ouverte={ouverte} surFermeture={surFermeture} titre={titre}>
      {ouverte && (
        <>
          {reglages.map((reglage) => (
            <LigneReglage key={reglage.id} reglage={reglage} zero={zero} />
          ))}
          {children}
          <Bouton variante="secondaire" className="mt-4 w-full" onClick={surFermeture}>
            {t('fermerFeuille')}
          </Bouton>
        </>
      )}
    </Feuille>
  );
}
