'use client';

import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { useId, useState, type ReactNode } from 'react';
import { Bascule } from '@/components/ui/Controles';
import type { Reglage, TypeSaisie } from './reglages';
import { useAfficherValeur } from './textes';
import { useBrouillonPartage } from './useBrouillon';

const NUMERIQUES: TypeSaisie[] = ['montant', 'taux', 'pourcentage', 'entier'];

export const modeSaisie = (type: TypeSaisie) =>
  type === 'entier' ? 'numeric' : NUMERIQUES.includes(type) ? 'decimal' : type === 'telephone' ? 'tel' : undefined;

function largeur({ type, unite }: Reglage): string {
  if (type === 'texteLong' || type === 'email') return 'tablette:w-60 bureau:w-70';
  if (type === 'dateHeure') return 'tablette:w-56';
  if (type === 'telephone') return 'tablette:w-47.5';
  if (type === 'choix') return 'tablette:w-42.5';
  return type === 'indicatif' || (type === 'entier' && !unite) ? 'tablette:w-22.5' : 'tablette:w-37.5';
}

interface PropsChamp {
  reglage: Reglage;
  /** Nom complet, quand le libellé visible ne suffit pas (cellule d'un tableau). */
  nom?: string;
  /** Texte affiché à la place de 0, hors saisie. */
  zero?: string;
  className?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

/** Contrôle compact d'un réglage : interrupteur, liste ou champ avec son unité. */
export function ChampReglage({ reglage, nom, zero, className, ...aria }: PropsChamp) {
  const brouillon = useBrouillonPartage();
  const { nommerUnite } = useAfficherValeur();
  const [actif, setActif] = useState(false);
  const { type, unite, options } = reglage;
  const saisie = brouillon.lire(reglage);
  const desactive = brouillon.verrouille(reglage);
  const enErreur = !actif && brouillon.erreur(reglage) !== undefined;
  const commun = {
    ...aria,
    'aria-label': aria['aria-labelledby'] ? undefined : (nom ?? reglage.libelle),
    'aria-invalid': enErreur || undefined,
    disabled: desactive,
  };

  if (typeof saisie === 'boolean') {
    return (
      <span className="flex w-fit">
        <Bascule {...commun} checked={saisie} onChange={({ target }) => brouillon.changer(reglage, target.checked)} />
      </span>
    );
  }
  const attributs = {
    ...commun,
    onFocus: () => setActif(true),
    onBlur: () => setActif(false),
    className:
      'h-full w-0 min-w-0 flex-1 truncate bg-transparent text-body-small font-bold outline-none disabled:cursor-not-allowed',
  };
  const montreZero = zero !== undefined && !actif && /^0([,.]0*)?$/.test(saisie);
  return (
    <div
      className={clsx(
        'flex h-12 w-full shrink-0 items-center gap-2 rounded-sm border px-3 transition bureau:h-10.5',
        'focus-within:border-primary focus-within:bg-bg-elevated focus-within:ring-3 focus-within:ring-primary/25',
        enErreur
          ? 'border-danger bg-surface-2'
          : brouillon.modifie(reglage)
            ? 'border-primary bg-bg-elevated'
            : 'border-transparent bg-surface-2',
        desactive && 'text-text-2',
        className ?? largeur(reglage),
      )}
    >
      {type === 'choix' ? (
        <select
          {...attributs}
          value={saisie}
          onChange={({ target }) => brouillon.changer(reglage, target.value)}
          className={clsx(attributs.className, 'cursor-pointer *:bg-bg-elevated *:text-text')}
        >
          {options?.map(({ valeur, libelle }) => (
            <option key={valeur} value={valeur}>
              {libelle}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...attributs}
          type={type === 'dateHeure' ? 'datetime-local' : 'text'}
          inputMode={modeSaisie(type)}
          autoComplete="off"
          value={montreZero ? zero : saisie}
          onChange={({ target }) => brouillon.changer(reglage, target.value)}
        />
      )}
      {unite && !montreZero && <span className="shrink-0 text-caption text-text-2">{nommerUnite(unite)}</span>}
    </div>
  );
}

/** Erreur, valeur d'avant et demande en attente d'un réglage. */
export function EtatReglage({ reglage, id }: { reglage: Reglage; id?: string }) {
  const t = useTranslations('configuration');
  const validation = useTranslations('validation');
  const brouillon = useBrouillonPartage();
  const { afficher } = useAfficherValeur();
  const attente = brouillon.attente(reglage);
  const demandee = attente && reglage.champ in attente.apres;
  const erreur = brouillon.erreur(reglage);
  return (
    <span id={id} className="block text-caption empty:hidden">
      {erreur && <span className="block text-danger">{validation(erreur)}</span>}
      {brouillon.modifie(reglage) && (
        <span className="block font-medium break-words text-text-2">
          {t('avant', { valeur: afficher(reglage.valeur, reglage) })}
        </span>
      )}
      {demandee && (
        <span className="block break-words text-warning">
          {t('valeurEnAttente', { valeur: afficher(attente.apres[reglage.champ], reglage) })}
        </span>
      )}
    </span>
  );
}

const CLASSE_LIGNE =
  'flex flex-col gap-3 border-b border-divider py-3.5 last:border-b-0 tablette:flex-row tablette:justify-between tablette:gap-4';

/** Ligne d'une carte de réglages : libellé à gauche, valeur à droite, l'un sous l'autre sur mobile. */
export function LigneReglage({ reglage, note, zero }: { reglage: Reglage; note?: string | null; zero?: string }) {
  const id = useId();
  const modifie = useBrouillonPartage().modifie(reglage);
  return (
    <div className={CLASSE_LIGNE}>
      <div className="flex min-w-0 flex-1 gap-4">
        {modifie && <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />}
        <div className="min-w-0">
          <p id={id} className="text-body-small font-semibold">
            {reglage.libelle}
          </p>
          {reglage.description && <p className="text-body-small text-text-2">{reglage.description}</p>}
          {note && <p className="text-caption font-medium text-text-2">{note}</p>}
          <EtatReglage reglage={reglage} id={`${id}-etat`} />
        </div>
      </div>
      <ChampReglage reglage={reglage} zero={zero} aria-labelledby={id} aria-describedby={`${id}-etat`} />
    </div>
  );
}

interface PropsFixe {
  libelle: string;
  description?: string;
  children: ReactNode;
}

/** Même ligne, pour une information qui ne se modifie pas ici, ou une action. */
export function LigneFixe({ libelle, description, children }: PropsFixe) {
  return (
    <div className={CLASSE_LIGNE}>
      <div className="min-w-0">
        <p className="text-body-small font-semibold">{libelle}</p>
        {description && <p className="text-body-small break-words text-text-2">{description}</p>}
      </div>
      {children}
    </div>
  );
}
