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

const { client, equipe } = api;

/** Envoie le fichier tel quel : le contrat décrit une image par une chaîne binaire. */
export const envoyerImageIdentite = (face: FaceDocument, image: File) =>
  lire(
    client.POST('/v1/identite/images/{face}', {
      params: { path: { face } },
      headers: { 'Content-Type': image.type },
      body: '',
      bodySerializer: () => image,
    }),
  );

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
