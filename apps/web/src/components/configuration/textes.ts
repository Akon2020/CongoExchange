import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useMessageErreur } from '@/hooks/useErreurs';
import { ErreurApi } from '@/lib/api/erreurs';
import type { Modification } from '@/lib/api/services';
import { formaterDecimal } from '@/lib/format';
import { FORMES_CHAMPS, estChamp, formeParametre, type Champ, type Forme, type Reglage } from './reglages';

/** Valeurs d'un réglage à choix fermé, dans la langue de l'interface. */
export function useOptions() {
  const t = useTranslations('configuration.options');
  const langues = ['fr', 'en'].map((valeur) => ({ valeur, libelle: t(`langues.${valeur as 'fr' | 'en'}`) }));
  const themes = (['systeme', 'clair', 'sombre'] as const).map((valeur) => ({
    valeur,
    libelle: t(`themes.${valeur}`),
  }));
  return { langues, themes };
}

/** Écrit une valeur de réglage telle que l'équipe la lit : `1 000,00 USD`, `Activé`, `15 min`. */
export function useAfficherValeur() {
  const t = useTranslations('configuration');
  const langue = useLocale();
  const format = useFormatter();
  const { langues, themes } = useOptions();
  const nommerUnite = (unite: string) => {
    const cle = `unites.${unite}` as 'unites.j';
    return t.has(cle) ? t(cle) : unite;
  };

  const afficher = (valeur: unknown, forme: Forme): string => {
    if (valeur === null || valeur === undefined || valeur === '') return t('vide');
    if (typeof valeur === 'boolean') return valeur ? t('active') : t('desactive');
    const texte = typeof valeur === 'string' || typeof valeur === 'number' ? String(valeur) : JSON.stringify(valeur);
    if (forme.type === 'dateHeure') return format.dateTime(new Date(texte), { dateStyle: 'short', timeStyle: 'short' });
    if (forme.type === 'choix') {
      const options = [...(forme.options ?? []), ...langues, ...themes];
      return options.find((option) => option.valeur === texte)?.libelle ?? texte;
    }
    const estNombre = typeof valeur === 'number' || ['montant', 'taux', 'pourcentage'].includes(forme.type);
    const nombre = estNombre ? formaterDecimal(texte, langue, forme.type === 'montant' ? 2 : 0) : texte;
    return forme.unite ? `${nombre}\u00a0${nommerUnite(forme.unite)}` : nombre;
  };
  return { afficher, nommerUnite };
}

export function useNommerChamp() {
  const t = useTranslations('configuration.champs');
  return (champ: Champ) => t(champ);
}

export interface LigneModification {
  champ: string | null;
  avant: string;
  apres: string;
}

/** Détaille une demande champ par champ. Un paramètre n'a qu'une valeur, sans nom de champ. */
export function useDecrireModification() {
  const { afficher } = useAfficherValeur();
  const nommer = useNommerChamp();
  return ({ parametre, avant, apres }: Modification): LigneModification[] =>
    Object.keys(apres)
      // Un identifiant technique n'apprend rien : le libellé de la demande nomme déjà la ligne.
      .filter((nom) => parametre !== null || estChamp(nom))
      .map((nom) => {
        const forme = parametre ? formeParametre(parametre) : FORMES_CHAMPS[nom as Champ];
        return {
          champ: parametre ? null : nommer(nom as Champ),
          avant: afficher(avant[nom], forme),
          apres: afficher(apres[nom], forme),
        };
      });
}

/** Une demande refusée par l'API pour un réglage précis : son nom est ajouté au message. */
export function useMessageDemande() {
  const t = useTranslations('configuration');
  const messageErreur = useMessageErreur();
  return (erreur: unknown, reglages: Reglage[]): string => {
    const champs = erreur instanceof ErreurApi ? Object.keys((erreur.details.champs as object | undefined) ?? {}) : [];
    const cites = reglages.filter(({ cle, champ }) =>
      champs.some((nom) => nom === cle || nom.split('.').at(-1) === champ),
    );
    return cites.length > 0
      ? t('aVerifier', { champs: cites.map(({ libelle }) => libelle).join(', ') })
      : messageErreur(erreur);
  };
}
