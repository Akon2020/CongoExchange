import type { StatutOperation, TypeOperation } from '../../db/models';

type Transitions = Partial<Record<StatutOperation, readonly StatutOperation[]>>;

const PAIEMENT: Transitions = {
  initie: ['enAttentePaiement'],
  enAttentePaiement: ['paiementDeclare', 'annule'],
  paiementDeclare: ['enVerification', 'termine', 'echoue'],
  enVerification: ['termine', 'echoue'],
};

/** Changements de statut permis, par type. Un dépôt et un retrait de gains viendront avec leur module. */
const TRANSITIONS: Partial<Record<TypeOperation, Transitions>> = {
  achat: PAIEMENT,
  // Une vente depuis le portefeuille interne passe directement à l'équipe.
  vente: { ...PAIEMENT, initie: ['enAttentePaiement', 'enVerification'] },
  conversion: { initie: ['termine'] },
  envoi: { initie: ['termine', 'enVerification'], enVerification: ['termine', 'echoue'] },
  retrait: {
    initie: ['enVerification', 'annule'],
    enVerification: ['enTraitement', 'echoue'],
    enTraitement: ['termine', 'echoue'],
  },
};

const FINAUX: readonly StatutOperation[] = ['termine', 'confirme', 'echoue', 'annule'];

export const estFinal = (statut: StatutOperation): boolean => FINAUX.includes(statut);

export const estTransitionPermise = (type: TypeOperation, avant: StatutOperation, apres: StatutOperation): boolean =>
  TRANSITIONS[type]?.[avant]?.includes(apres) ?? false;
