import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import {
  corpsModele,
  corpsRefus,
  parametresAdresse,
  parametresModele,
  parametresModification,
  requeteModifications,
  schemaCryptosGestion,
  schemaDevisesGestion,
  schemaEssai,
  schemaModele,
  schemaModeles,
  schemaModification,
  schemaModifications,
  schemaModificationsCreees,
  schemaNiveauxGestion,
  schemaOperateurs,
  schemaParametres,
  schemaPaysGestion,
  schemaReseaux,
} from './configuration.schema';
import { corpsDemande } from './demandes.schema';

export function documenterGestion(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/configuration', 'Configuration');
  const voir = { acces: 'equipe', permission: 'configuration.voir' } as const;
  const approuver = { acces: 'equipe', permission: 'configuration.approuver' } as const;
  const modeles = { acces: 'equipe', permission: 'croissance.modeles' } as const;

  const listes = [
    ['/parametres', 'Liste les paramètres', schemaParametres],
    ['/devises', 'Liste les devises et leur taux en vigueur', schemaDevisesGestion],
    ['/pays', 'Liste les pays, leurs opérateurs et leurs comptes marchands', schemaPaysGestion],
    ['/operateurs', 'Lit le catalogue des opérateurs Mobile Money', schemaOperateurs],
    ['/cryptos', 'Liste les cryptos, leurs réseaux et leurs adresses de réserve', schemaCryptosGestion],
    ['/reseaux', 'Lit le catalogue des réseaux', schemaReseaux],
    ['/niveaux-verification', 'Liste les plafonds par niveau de vérification', schemaNiveauxGestion],
    ['/modeles-messages', 'Liste les modèles de messages', schemaModeles],
  ] as const;
  for (const [chemin, resume, schema] of listes) {
    decrire({ methode: 'get', chemin, resume, ...voir, succes: { description: 'Liste.', schema } });
  }
  decrire({
    methode: 'post',
    chemin: '/adresses-reserve/{idAdresseReserve}/verification',
    resume: "Atteste qu'un envoi et une réception ont réussi avec cette adresse",
    description: "Exigé avant d'activer l'adresse.",
    acces: 'equipe',
    permission: 'finance.moyensPaiement',
    parametres: parametresAdresse,
    succes: { statut: 204, description: 'Test enregistré.' },
    erreurs: [404],
  });

  decrire({
    methode: 'get',
    chemin: '/modifications',
    resume: 'Liste les demandes de modification, de la plus récente à la plus ancienne',
    description: 'Les moyens de paiement sont absents sans la permission `finance.reserves`.',
    ...voir,
    requete: requeteModifications,
    succes: { description: 'Demandes.', schema: schemaModifications },
  });
  decrire({
    methode: 'post',
    chemin: '/modifications',
    resume: 'Demande une ou plusieurs modifications',
    description:
      "Tout est accepté ou rien. Un réglage simple est appliqué aussitôt (`appliquee`) ; un réglage sensible attend " +
      "l'approbation d'une autre personne (`enAttente`). Chaque élément exige aussi la permission de son écran : " +
      '`configuration.fraisLimites`, `configuration.paysReseaux`, `configuration.generaux`, ' +
      '`croissance.parrainage` ou `finance.moyensPaiement`.',
    ...voir,
    corps: corpsDemande,
    succes: { statut: 201, description: 'Demandes enregistrées.', schema: schemaModificationsCreees },
    erreurs: [404, 409],
  });
  const decision = { description: 'Demande à jour.', schema: schemaModification };
  decrire({
    methode: 'post',
    chemin: '/modifications/{idModification}/approbation',
    resume: 'Approuve et applique une demande',
    description: "Refusé au demandeur, et si la valeur a changé depuis la demande.",
    ...approuver,
    parametres: parametresModification,
    succes: decision,
    erreurs: [404, 409],
  });
  decrire({
    methode: 'post',
    chemin: '/modifications/{idModification}/refus',
    resume: 'Refuse une demande',
    ...approuver,
    parametres: parametresModification,
    corps: corpsRefus,
    succes: decision,
    erreurs: [404, 409],
  });
  decrire({
    methode: 'post',
    chemin: '/modifications/{idModification}/annulation',
    resume: 'Retire sa propre demande',
    ...voir,
    parametres: parametresModification,
    succes: decision,
    erreurs: [404, 409],
  });
  decrire({
    methode: 'post',
    chemin: '/modifications/{idModification}/restauration',
    resume: "Redemande les valeurs d'avant une modification",
    description: 'Mêmes contrôles et même approbation que toute autre demande.',
    ...voir,
    parametres: parametresModification,
    corps: corpsRefus,
    succes: { statut: 201, description: 'Nouvelle demande.', schema: schemaModificationsCreees },
    erreurs: [404, 409],
  });

  decrire({
    methode: 'put',
    chemin: '/modeles-messages/{idModeleMessage}',
    resume: "Modifie le texte d'un modèle de message",
    description: 'Appliqué aussitôt et tracé. Seules les variables listées sont acceptées.',
    ...modeles,
    parametres: parametresModele,
    corps: corpsModele,
    succes: { description: 'Modèle à jour.', schema: schemaModele },
    erreurs: [404],
  });
  decrire({
    methode: 'post',
    chemin: '/modeles-messages/{idModeleMessage}/essai',
    resume: "Envoie un email d'essai au membre connecté",
    description: 'Le texte envoyé est celui de la requête, avec des valeurs fictives.',
    ...modeles,
    parametres: parametresModele,
    corps: corpsModele,
    succes: { description: "Résultat de l'envoi.", schema: schemaEssai },
    erreurs: [404, 409],
  });
}
