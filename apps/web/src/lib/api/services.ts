import type { Espace } from '@/config/espaces';
import { api, lire } from './navigateur';
import type { components } from './schema';

type Schemas = components['schemas'];

export type Compte = Schemas['Compte'];
export type EtapeAttendue = Schemas['EtapeAttendue'];
export type PreparationTotp = Schemas['PreparationTotp'];
export type ProfilMembre = Schemas['ProfilMembre'];
export type Membre = Schemas['Membres']['donnees'][number];
export type InvitationMembre = Schemas['Invitations']['donnees'][number];
export type Roles = Schemas['Roles'];
export type EvenementAudit = Schemas['EvenementAudit'];
export type Preference = Schemas['PreferencesMembre']['donnees'][number];
export type Pays = Schemas['ListePays']['donnees'][number];
export type Parametre = Schemas['Parametres']['donnees'][number];
export type DeviseGestion = Schemas['DevisesGestion']['donnees'][number];
export type PaysGestion = Schemas['PaysGestion']['donnees'][number];
export type CryptoGestion = Schemas['CryptosGestion']['donnees'][number];
export type NiveauGestion = Schemas['NiveauxGestion']['donnees'][number];
export type Modification = Schemas['Modification'];
export type DemandeModification = Schemas['DemandeModification'];
export type ModificationDemandee = DemandeModification['modifications'][number];
export type CreationDemandee = DemandeModification['creations'][number];
export type Marche = Schemas['Marches']['donnees'][number];
export type DetailMarche = Schemas['Marche'];
export type Portefeuille = Schemas['Portefeuille'];
export type Operation = Schemas['Operations']['donnees'][number];
export type DetailOperation = Schemas['Operation'];
export type Identite = Schemas['Identite'];
export type EtatIdentite = Identite['etat'];
export type TypeDocument = Schemas['DemandeIdentite']['typeDocument'];
export type FaceDocument = Schemas['ImageIdentite']['face'];
export type LigneVerification = Schemas['VerificationsIdentite']['donnees'][number];
export type Verification = Schemas['VerificationIdentite'];
export type DecisionIdentite = Schemas['DecisionIdentite'];
export type LigneClient = Schemas['Clients']['donnees'][number];
export type FicheClient = Schemas['Client'];
export type ModeleMessage = Schemas['ModeleMessage'];
export type Crypto = Schemas['ListeCryptos']['donnees'][number];
export type Cotation = Schemas['Cotation'];
export type CompteMobileMoney = Schemas['ComptesMobileMoney']['donnees'][number];
export type Destinataire = Schemas['Destinataire'];
export type PaiementDeclare = Schemas['PaiementDeclare'];
export type LigneOrdre = Schemas['Ordres']['donnees'][number];
export type Ordre = Schemas['Ordre'];
export type LigneRetrait = Schemas['Retraits']['donnees'][number];
export type Retrait = Schemas['Retrait'];
export type LigneEnvoi = Schemas['Envois']['donnees'][number];
export type Envoi = Schemas['Envoi'];
export type Rejet = Schemas['RejetOperation'];

const { client, equipe } = api;

/** Envoie le fichier tel quel : le contrat décrit une image par une chaîne binaire. */
const corpsImage = (image: File) => ({
  headers: { 'Content-Type': image.type },
  body: '',
  bodySerializer: () => image,
});

export const envoyerImageIdentite = (face: FaceDocument, image: File) =>
  lire(client.POST('/v1/identite/images/{face}', { params: { path: { face } }, ...corpsImage(image) }));

/** Opération à créer, avec les montants que le client a vus (`attendu`). */
export type NouvelleOperation =
  | { type: 'achat'; corps: Schemas['NouvelAchat'] }
  | { type: 'vente'; corps: Schemas['NouvelleVente'] }
  | { type: 'conversion'; corps: Schemas['NouvelleConversion'] }
  | { type: 'envoi'; corps: Schemas['NouvelEnvoi'] }
  | { type: 'retrait'; corps: Schemas['NouveauRetrait'] };

/** La même clé, renvoyée après une coupure, ne crée pas de seconde opération. */
export function creerOperation({ type, corps }: NouvelleOperation, cle: string): Promise<DetailOperation> {
  const params = { header: { 'Idempotency-Key': cle } };
  switch (type) {
    case 'achat':
      return lire(client.POST('/v1/operations/achats', { params, body: corps }));
    case 'vente':
      return lire(client.POST('/v1/operations/ventes', { params, body: corps }));
    case 'conversion':
      return lire(client.POST('/v1/operations/conversions', { params, body: corps }));
    case 'envoi':
      return lire(client.POST('/v1/operations/envois', { params, body: corps }));
    case 'retrait':
      return lire(client.POST('/v1/operations/retraits', { params, body: corps }));
  }
}

const cible = (reference: string) => ({ params: { path: { reference } } });

export const servicesOperation = {
  declarer: (reference: string, body: PaiementDeclare) =>
    lire(client.POST('/v1/operations/{reference}/paiement', { ...cible(reference), body })),
  joindrePreuve: (reference: string, image: File) =>
    lire(client.POST('/v1/operations/{reference}/preuve', { ...cible(reference), ...corpsImage(image) })),
  annuler: (reference: string) => lire(client.POST('/v1/operations/{reference}/annulation', cible(reference))),
  confirmer: (reference: string, code: string) =>
    lire(client.POST('/v1/operations/{reference}/confirmation', { ...cible(reference), body: { code } })),
  renvoyerCode: (reference: string) => lire(client.POST('/v1/operations/{reference}/code', cible(reference))),
};

/** Actions de l'équipe sur un ordre, un retrait ou un envoi. Chacune rend l'opération à jour. */
export const servicesOrdre = {
  prendreEnCharge: (reference: string, reprendre: boolean) =>
    lire(equipe.POST('/v1/ordres/{reference}/prise-en-charge', { ...cible(reference), body: { reprendre } })),
  cocher: (reference: string, controles: Schemas['ControlesOrdre']['controles']) =>
    lire(equipe.POST('/v1/ordres/{reference}/controles', { ...cible(reference), body: { controles } })),
  demanderPrecision: (reference: string, message: string) =>
    lire(equipe.POST('/v1/ordres/{reference}/precision', { ...cible(reference), body: { message } })),
  joindrePreuve: (reference: string, image: File) =>
    lire(equipe.POST('/v1/ordres/{reference}/preuve', { ...cible(reference), ...corpsImage(image) })),
  valider: (reference: string, body: Schemas['ValidationOrdre']) =>
    lire(equipe.POST('/v1/ordres/{reference}/validation', { ...cible(reference), body })),
  rejeter: (reference: string, body: Rejet) =>
    lire(equipe.POST('/v1/ordres/{reference}/rejet', { ...cible(reference), body })),
};

export const servicesRetrait = {
  valider: (reference: string) => lire(equipe.POST('/v1/retraits/{reference}/validation', cible(reference))),
  confirmerEnvoi: (reference: string, txid: string) =>
    lire(equipe.POST('/v1/retraits/{reference}/diffusion', { ...cible(reference), body: { txid } })),
  rejeter: (reference: string, body: Rejet) =>
    lire(equipe.POST('/v1/retraits/{reference}/rejet', { ...cible(reference), body })),
};

export const servicesEnvoi = {
  debloquer: (reference: string) => lire(equipe.POST('/v1/envois/{reference}/deblocage', cible(reference))),
  refuser: (reference: string, body: Rejet) =>
    lire(equipe.POST('/v1/envois/{reference}/refus', { ...cible(reference), body })),
};

const cibleCompte = (idCompteMobileMoney: string) => ({ params: { path: { idCompteMobileMoney } } });

export const servicesMobileMoney = {
  demanderCode: (body: { operateur: string; numero: string }) =>
    lire(client.POST('/v1/comptes-mobile-money/codes', { body })),
  ajouter: (body: { operateur: string; numero: string; code: string }) =>
    lire(client.POST('/v1/comptes-mobile-money', { body })),
  choisirParDefaut: (idCompte: string) =>
    lire(client.POST('/v1/comptes-mobile-money/{idCompteMobileMoney}/par-defaut', cibleCompte(idCompte))),
  retirer: (idCompte: string) =>
    lire(client.DELETE('/v1/comptes-mobile-money/{idCompteMobileMoney}', cibleCompte(idCompte))),
};

/** Les mêmes actions existent pour un client et pour un membre, à deux adresses. */
export const servicesSecurite = {
  client: {
    lireSessions: () => lire(client.GET('/v1/compte/sessions')),
    fermerSession: (idSession: string) =>
      lire(client.DELETE('/v1/compte/sessions/{idSession}', { params: { path: { idSession } } })),
    fermerAutresSessions: () => lire(client.DELETE('/v1/compte/sessions')),
    changerMotDePasse: (body: Schemas['ChangementMotDePasse']) =>
      lire(client.POST('/v1/compte/mot-de-passe', { body })),
    preparerTotp: (body: Schemas['Confirmation']) => lire(client.POST('/v1/compte/totp/preparation', { body })),
    activerTotp: (body: Schemas['ActivationTotp']) => lire(client.POST('/v1/compte/totp/activation', { body })),
    regenererCodes: (body: Schemas['Confirmation']) => lire(client.POST('/v1/compte/codes-secours', { body })),
  },
  equipe: {
    lireSessions: () => lire(equipe.GET('/v1/equipe/moi/sessions')),
    fermerSession: (idSession: string) =>
      lire(equipe.DELETE('/v1/equipe/moi/sessions/{idSession}', { params: { path: { idSession } } })),
    fermerAutresSessions: () => lire(equipe.DELETE('/v1/equipe/moi/sessions')),
    changerMotDePasse: (body: Schemas['ChangementMotDePasse']) =>
      lire(equipe.POST('/v1/equipe/moi/mot-de-passe', { body })),
    preparerTotp: (body: Schemas['Confirmation']) => lire(equipe.POST('/v1/equipe/moi/totp/preparation', { body })),
    activerTotp: (body: Schemas['ActivationTotp']) => lire(equipe.POST('/v1/equipe/moi/totp/activation', { body })),
    regenererCodes: (body: Schemas['Confirmation']) => lire(equipe.POST('/v1/equipe/moi/codes-secours', { body })),
  },
} satisfies Record<Espace, unknown>;

export const servicesReinitialisation = {
  client: {
    demander: (email: string) => lire(client.POST('/v1/auth/mot-de-passe-oublie', { body: { email } })),
    enregistrer: (body: Schemas['ReinitialisationMotDePasse']) =>
      lire(client.POST('/v1/auth/reinitialisation', { body })),
  },
  equipe: {
    demander: (email: string) => lire(equipe.POST('/v1/equipe/auth/mot-de-passe-oublie', { body: { email } })),
    enregistrer: (body: Schemas['ReinitialisationMotDePasse']) =>
      lire(equipe.POST('/v1/equipe/auth/reinitialisation', { body })),
  },
} satisfies Record<Espace, unknown>;
