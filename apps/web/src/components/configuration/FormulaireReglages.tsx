'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Champ, ChampSelection, ZoneTexte } from '@/components/ui/Champ';
import { useDemande } from '@/hooks/useConfiguration';
import type { CreationDemandee } from '@/lib/api/services';
import { useAnnonceDemande, type Annonce } from './annonces';
import { modeSaisie } from './ChampReglage';
import { estMotif } from './EcranReglages';
import { analyserSaisie, composerCreation, composerModifications, type Entree, type Reglage } from './reglages';
import { useAfficherValeur, useMessageDemande } from './textes';
import { useBrouillon, type Brouillon } from './useBrouillon';

interface Props {
  reglages: Reglage[];
  /** Nouvelle ligne à créer, avec ses valeurs déjà connues. Sans elle, les réglages existants sont modifiés. */
  creation?: { entite: CreationDemandee['entite']; valeurs: Record<string, unknown> };
  /** Valeurs déduites de la saisie, pour une création. */
  completer?: (valeurs: Record<string, unknown>) => Record<string, unknown>;
  action?: string;
  /** Donne le focus au premier champ, quand le formulaire remplace un autre contenu. */
  focus?: boolean;
  avertissement?: string;
  surFermeture?: () => void;
  surAnnonce: (annonce: Annonce) => void;
  children?: ReactNode;
}

/** Formulaire complet, motif compris, pour quelques réglages ou pour une nouvelle ligne. */
export function FormulaireReglages({
  reglages,
  creation,
  completer,
  action,
  focus = false,
  avertissement,
  surFermeture,
  surAnnonce,
  children,
}: Props) {
  const t = useTranslations('configuration');
  const commun = useTranslations('commun');
  const langue = useLocale();
  const brouillon = useBrouillon();
  const demande = useDemande();
  const annoncer = useAnnonceDemande();
  const messageDemande = useMessageDemande();
  const [motif, setMotif] = useState('');
  const [verifie, setVerifie] = useState(false);
  const [sansChangement, setSansChangement] = useState(false);

  const entrees: Entree[] = creation
    ? reglages.map((reglage) => ({ reglage, saisie: brouillon.lire(reglage) }))
    : brouillon.entrees;
  const fermer = () => {
    brouillon.vider();
    setMotif('');
    setVerifie(false);
    demande.reset();
    surFermeture?.();
  };

  const envoyer = () => {
    setVerifie(true);
    setSansChangement(entrees.length === 0);
    const estValide = entrees.every(({ reglage, saisie }) => !analyserSaisie(reglage, saisie, langue).erreur);
    if (entrees.length === 0 || !estValide || !estMotif(motif)) return;
    const corps = creation
      ? composerCreation({ ...creation, completer }, entrees, motif.trim(), langue)
      : composerModifications(entrees, motif.trim(), langue);
    demande.mutate(corps, {
      onSuccess: (modifications) => {
        surAnnonce(annoncer(modifications));
        fermer();
      },
    });
  };

  const erreur = demande.error
    ? messageDemande(demande.error, entrees.map(({ reglage }) => reglage))
    : sansChangement && entrees.length === 0
      ? t('aucunChangement')
      : undefined;

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(evenement) => {
        evenement.preventDefault();
        envoyer();
      }}
    >
      {erreur && <Bandeau ton="erreur">{erreur}</Bandeau>}
      {children}
      {reglages.map((reglage, rang) => (
        <ChampFormulaire
          key={reglage.id}
          {...{ reglage, brouillon }}
          montreErreur={verifie}
          autoFocus={focus && rang === 0}
        />
      ))}
      <ZoneTexte
        libelle={t('motif')}
        placeholder={t('motifAide')}
        value={motif}
        maxLength={255}
        onChange={({ target }) => setMotif(target.value)}
        erreur={verifie && !estMotif(motif) ? t('motifRequis') : undefined}
      />
      {avertissement && <Bandeau ton="attention">{avertissement}</Bandeau>}
      <div className="flex flex-wrap justify-end gap-2.5">
        <Bouton variante="contour" taille="compact" onClick={fermer}>
          {commun('annuler')}
        </Bouton>
        <Bouton type="submit" taille="compact" chargement={demande.isPending}>
          {action ?? commun('enregistrer')}
        </Bouton>
      </div>
    </form>
  );
}

interface PropsChamp {
  reglage: Reglage;
  brouillon: Brouillon;
  montreErreur: boolean;
  autoFocus: boolean;
}

function ChampFormulaire({ reglage, brouillon, montreErreur, autoFocus }: PropsChamp) {
  const t = useTranslations('configuration');
  const validation = useTranslations('validation');
  const langue = useLocale();
  const { afficher, nommerUnite } = useAfficherValeur();
  const { type, libelle, description, unite, options } = reglage;
  const saisie = brouillon.lire(reglage);
  const erreur = montreErreur ? analyserSaisie(reglage, saisie, langue).erreur : undefined;
  const attente = brouillon.attente(reglage);
  const enAttente = attente && reglage.champ in attente.apres;
  const commun = {
    libelle: unite === '%' ? `${libelle} (%)` : libelle,
    disabled: brouillon.verrouille(reglage),
    erreur: erreur && validation(erreur),
    aide: enAttente
      ? t('valeurEnAttente', { valeur: afficher(attente.apres[reglage.champ], reglage) })
      : (description ?? undefined),
    autoFocus,
  };
  const valeur = typeof saisie === 'string' ? saisie : '';
  if (type === 'choix') {
    return (
      <ChampSelection {...commun} value={valeur} onChange={({ target }) => brouillon.changer(reglage, target.value)}>
        {options?.map((option) => (
          <option key={option.valeur} value={option.valeur}>
            {option.libelle}
          </option>
        ))}
      </ChampSelection>
    );
  }
  return (
    <Champ
      {...commun}
      type={type === 'couleur' ? 'color' : 'text'}
      inputMode={modeSaisie(type)}
      autoComplete="off"
      apres={unite && <span className="shrink-0 text-label">{nommerUnite(unite)}</span>}
      value={valeur}
      onChange={({ target }) => brouillon.changer(reglage, target.value)}
    />
  );
}
