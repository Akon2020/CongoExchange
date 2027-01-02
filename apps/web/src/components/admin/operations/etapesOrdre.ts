import { estFinie } from '@/components/client/operations/etapes';
import type { EtapeSuivi } from '@/components/ui/Etats';
import type { Ordre } from '@/lib/api/services';

export interface EtapeOrdre {
  cle: Ordre['statut'] | 'assigne' | 'precision' | 'validation' | 'fin';
  etat: EtapeSuivi['etat'];
  /** Absente pour une étape à venir. */
  date?: string;
  auteur?: Ordre['etapes'][number]['auteur'];
  membre?: string | null;
  commentaire?: string | null;
}

/** Historique vu par l'équipe : qui a fait quoi, les messages envoyés au client, puis ce qui reste. */
export function listerEtapesOrdre({
  statut,
  etapes,
  assigneA,
}: Pick<Ordre, 'statut' | 'etapes' | 'assigneA'>): EtapeOrdre[] {
  const finie = estFinie(statut);
  const estRatee = statut === 'echoue' || statut === 'annule';
  // Une fois le paiement déclaré, l'attente du paiement n'apprend plus rien.
  const utiles = etapes.filter((etape, i) => etape.statut !== 'enAttentePaiement' || i === etapes.length - 1);
  const passees = utiles.map((etape, i): EtapeOrdre => {
    const estMessage = etape.statut === utiles[i - 1]?.statut;
    const estAssignee = etape.statut === 'enVerification' && assigneA !== null && !estMessage;
    return {
      cle: estMessage ? 'precision' : estAssignee ? 'assigne' : etape.statut,
      etat: 'faite',
      date: etape.date,
      auteur: etape.auteur,
      membre: estAssignee ? assigneA.nom : etape.membre,
      commentaire: etape.commentaire,
    };
  });
  const derniere = passees.at(-1);
  if (derniere) derniere.etat = !finie ? 'enCours' : estRatee ? 'echec' : 'faite';
  return finie ? passees : [...passees, { cle: 'validation', etat: 'aVenir' }, { cle: 'fin', etat: 'aVenir' }];
}
