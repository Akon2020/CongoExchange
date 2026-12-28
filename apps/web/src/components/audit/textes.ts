import { useTranslations } from 'next-intl';
import type { EvenementAudit } from '@/lib/api/services';

/** Actions connues, pour le filtre. Une action inconnue s'affiche par son code. */
export const ACTIONS_AUDIT = [
  'client.inscription',
  'client.motDePasseModifie',
  'client.motDePasseReinitialise',
  'client.totpActive',
  'client.totpDesactive',
  'client.codesSecoursRegeneres',
  'client.suspendu',
  'client.reactive',
  'client.noteAjoutee',
  'identite.demandee',
  'identite.imageConsultee',
  'identite.validee',
  'identite.refusee',
  'identite.documentDemande',
  'membre.connexion',
  'membre.profilModifie',
  'membre.motDePasseModifie',
  'membre.motDePasseReinitialise',
  'membre.totpActive',
  'membre.codesSecoursRegeneres',
  'membre.roleModifie',
  'membre.suspendu',
  'membre.reactive',
  'membre.desactive',
  'membre.totpReinitialise',
  'invitation.envoyee',
  'invitation.renvoyee',
  'invitation.annulee',
  'invitation.acceptee',
  'invitation.premierSuperAdministrateur',
  'configuration.modificationDemandee',
  'configuration.modificationAppliquee',
  'configuration.modificationApprouvee',
  'configuration.modificationRefusee',
  'configuration.modificationAnnulee',
  'configuration.adresseTestee',
  'configuration.modeleModifie',
] as const;

type ActionConnue = (typeof ACTIONS_AUDIT)[number];

export function useTextesAudit() {
  const t = useTranslations('admin.audit');
  return {
    nommerAction: (action: string) => {
      const connue = ACTIONS_AUDIT.find((code) => code === action) as ActionConnue | undefined;
      return connue ? t(`actions.${connue}`) : action;
    },
    nommerAuteur: ({ acteur, auteur }: Pick<EvenementAudit, 'acteur' | 'auteur'>) =>
      acteur === 'systeme' ? t('systeme') : (auteur?.nom ?? t('supprime')),
    nommerRole: ({ acteur, auteur }: Pick<EvenementAudit, 'acteur' | 'auteur'>) =>
      acteur === 'client' ? t('client') : (auteur?.role ?? null),
  };
}

const formaterValeur = (valeur: unknown) =>
  typeof valeur === 'string' || typeof valeur === 'number' ? String(valeur) : JSON.stringify(valeur);

/** Résumé d'une ligne : l'élément visé, puis les nouvelles valeurs ou le motif. */
export function resumerEvenement({ entite, idEntite, valeurApres, motif }: EvenementAudit): string {
  const valeurs = Object.entries(valeurApres ?? {}).map(([champ, valeur]) => `${champ} : ${formaterValeur(valeur)}`);
  return [idEntite ? `${entite} ${idEntite}` : entite, ...valeurs, ...(motif ? [motif] : [])].join(' · ');
}
