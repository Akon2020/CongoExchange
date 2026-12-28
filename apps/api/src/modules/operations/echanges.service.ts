import { QueryTypes, type Sequelize } from 'sequelize';
import type { Operation} from '../../db/models';
import { DetailConversion, DetailEnvoi, Utilisateur } from '../../db/models';
import { estSuperieur } from '../../lib/argent';
import { ErreurMetier, refuserChamp } from '../../lib/erreurs';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import type { ServiceRegistre } from '../registre/registre.service';
import { lireCodePays } from './plafonds';
import { exigerAttendu, type ServiceCotations } from './cotations.service';
import type { DemandeConversion, DemandeEnvoi } from './creation.schema';
import { bloquer, mouvementConversion, mouvementEnvoi } from './mouvements';
import type { Demandeur, ServiceOperations } from './operations.service';

const DESTINATAIRES_RECENTS = 5;

const presenterDestinataire = ({ prenom, nom, email, niveauVerification }: Utilisateur) => ({
  nom: `${prenom} ${nom.charAt(0)}.`,
  email,
  estVerifie: niveauVerification > 0,
});

/** Conversions et envois entre clients : immédiats, sans intervention de l'équipe sous le seuil de contrôle. */
export class ServiceEchanges {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly operations: ServiceOperations,
    private readonly cotations: ServiceCotations,
    private readonly configuration: ServiceConfiguration,
    private readonly registre: ServiceRegistre,
  ) {}

  async convertir(demandeur: Demandeur, demande: DemandeConversion): Promise<string> {
    const { symbole, symboleCible, montantCrypto, attendu } = demande;
    const { operation } = await this.operations.creer(demandeur, 'conversion', montantCrypto, async (client) => {
      const devis = await this.cotations.coter(
        { type: 'conversion', symbole, symboleCible, montant: montantCrypto },
        await lireCodePays(client),
      );
      exigerAttendu(devis, attendu);
      return {
        devis,
        enregistrer: async ({ operation: conversion, transaction }) => {
          const { idOperation, idUtilisateur, idCrypto, reference } = conversion;
          const idCryptoCible = devis.cible?.idCrypto ?? '';
          const { montantRecu: montantCible, montantFrais } = devis;
          await DetailConversion.create(
            { idOperation, idCryptoCible, montantCible, tauxConversion: devis.tauxConversion ?? '0' },
            { transaction },
          );
          const lignes = mouvementConversion({
            idUtilisateur,
            idCrypto,
            montantCrypto,
            montantFrais,
            idCryptoCible,
            montantCible,
          });
          await this.registre.enregistrer({ libelle: `Conversion ${reference}`, idOperation, lignes }, transaction);
          await this.operations.changerStatut(conversion, 'termine', { auteur: 'systeme' }, transaction);
        },
      };
    });
    return operation.reference;
  }

  async envoyer(demandeur: Demandeur, demande: DemandeEnvoi): Promise<string> {
    const { symbole, montantCrypto, email, message, attendu } = demande;
    const { idUtilisateur } = demandeur;
    let idDestinataire = '';
    const { operation, estNouvelle } = await this.operations.creer(demandeur, 'envoi', montantCrypto, async (client) => {
      const destinataire = await this.trouverDestinataire(idUtilisateur, email);
      idDestinataire = destinataire.idUtilisateur;
      const pays = await lireCodePays(client);
      const devis = await this.cotations.coter({ type: 'envoi', symbole, montant: montantCrypto }, pays);
      exigerAttendu(devis, attendu);
      const estBloque = estSuperieur(
        devis.valeurReference,
        await this.configuration.lire('envois.seuilControle', { pays }),
      );
      return {
        devis,
        enregistrer: async ({ operation: envoi, transaction }) => {
          const { idOperation, idCrypto, reference } = envoi;
          const { montantFrais, montantTotal } = devis;
          await DetailEnvoi.create(
            {
              idOperation,
              idUtilisateurDestinataire: idDestinataire,
              message: message ?? null,
              estBloquePourControle: estBloque,
            },
            { transaction },
          );
          const compte = { idUtilisateur, idCrypto };
          const lignes = estBloque
            ? bloquer(compte, montantTotal)
            : mouvementEnvoi({ ...compte, idDestinataire, montantCrypto, montantFrais, montantTotal, estBloque });
          await this.registre.enregistrer({ libelle: `Envoi ${reference}`, idOperation, lignes }, transaction);
          const statut = estBloque ? 'enVerification' : 'termine';
          await this.operations.changerStatut(envoi, statut, { auteur: 'systeme' }, transaction);
        },
      };
    });
    if (estNouvelle && operation.statut === 'termine') await this.annoncerReception(operation, idDestinataire);
    return operation.reference;
  }

  /** Prévient le destinataire, sans dévoiler le nom complet de l'expéditeur. */
  async annoncerReception(envoi: Operation, idDestinataire: string): Promise<void> {
    const { nom } = presenterDestinataire(await Utilisateur.findByPk(envoi.idUtilisateur, { rejectOnEmpty: true }));
    this.operations.annoncer('envoiRecu', envoi, idDestinataire, {
      montant: envoi.montantCrypto,
      unite: envoi.uniteFrais,
      expediteur: nom,
    });
  }

  async chercherDestinataire(idUtilisateur: string, email: string) {
    return presenterDestinataire(await this.trouverDestinataire(idUtilisateur, email));
  }

  async listerDestinataires(idUtilisateur: string) {
    const recents = await this.sequelize.query<{ id: string }>(
      `SELECT d.idUtilisateurDestinataire AS id
       FROM operations o JOIN detailsEnvois d ON d.idOperation = o.idOperation
       JOIN utilisateurs u ON u.idUtilisateur = d.idUtilisateurDestinataire AND u.statut = 'actif'
       WHERE o.idUtilisateur = :idUtilisateur AND o.type = 'envoi'
       GROUP BY d.idUtilisateurDestinataire ORDER BY MAX(o.idOperation) DESC LIMIT :nombre`,
      { type: QueryTypes.SELECT, replacements: { idUtilisateur, nombre: DESTINATAIRES_RECENTS } },
    );
    const ids = recents.map(({ id }) => String(id));
    const clients = await Utilisateur.findAll({ where: { idUtilisateur: ids } });
    return ids.flatMap((id) => {
      const client = clients.find((candidat) => candidat.idUtilisateur === id);
      return client ? [presenterDestinataire(client)] : [];
    });
  }

  private async trouverDestinataire(idUtilisateur: string, email: string): Promise<Utilisateur> {
    const destinataire = await Utilisateur.findOne({ where: { email, statut: 'actif' } });
    if (!destinataire?.dateVerificationEmail) {
      throw new ErreurMetier(404, 'DESTINATAIRE_INTROUVABLE', "Aucun compte Congo Exchange n'utilise cette adresse.");
    }
    if (destinataire.idUtilisateur === idUtilisateur) {
      throw refuserChamp('email', 'Vous ne pouvez pas vous envoyer des cryptos');
    }
    return destinataire;
  }
}
