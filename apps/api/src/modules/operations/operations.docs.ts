import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import type { z } from '../../lib/zod';
import { requeteCotation, schemaCotation } from './cotations.schema';
import {
  corpsAchat,
  corpsCodeRetrait,
  corpsConversion,
  corpsDestinataire,
  corpsEnvoi,
  corpsPaiement,
  corpsRetrait,
  corpsVente,
  enteteIdempotence,
  schemaDestinataire,
  schemaDestinataires,
  schemaRenvoiCode,
} from './creation.schema';
import { parametresOperation, requeteOperations, schemaOperation, schemaOperations } from './operations.schema';

export function documenterOperations(registre: OpenAPIRegistry): void {
  creerDescripteur(registre, '/v1/cotations', 'Opérations')({
    methode: 'get',
    chemin: '',
    resume: "Calcule les montants et les frais d'une opération",
    description:
      "Rien n'est réservé. Les montants `montantTotal` et `montantRecu` se renvoient dans `attendu` pour créer l'opération.",
    acces: 'client',
    requete: requeteCotation,
    succes: { description: 'Cotation.', schema: schemaCotation },
    erreurs: [404, 409, 503],
  });

  const decrire = creerDescripteur(registre, '/v1/operations', 'Opérations');
  decrire({
    methode: 'get',
    chemin: '',
    resume: "Liste l'activité du client",
    acces: 'client',
    requete: requeteOperations,
    succes: { description: 'Opérations, de la plus récente à la plus ancienne.', schema: schemaOperations },
  });
  decrire({
    methode: 'get',
    chemin: '/{reference}',
    resume: "Lit le détail et la frise d'une opération",
    acces: 'client',
    parametres: parametresOperation,
    succes: { description: 'Opération.', schema: schemaOperation },
    erreurs: [404],
  });

  const creation = (chemin: string, resume: string, corps: z.ZodType, description?: string) =>
    decrire({
      methode: 'post',
      chemin,
      resume,
      description,
      acces: 'client',
      entetes: enteteIdempotence,
      corps,
      succes: { statut: 201, description: "Opération créée, ou déjà créée avec la même clé.", schema: schemaOperation },
      erreurs: [403, 404, 409, 503],
    });
  creation('/achats', 'Crée un achat payé par Mobile Money', corpsAchat);
  creation('/ventes', 'Crée une vente payée sur Mobile Money', corpsVente);
  creation('/conversions', 'Convertit une crypto du portefeuille en une autre', corpsConversion);
  creation(
    '/envois',
    'Envoie des cryptos à un autre client',
    corpsEnvoi,
    "Immédiat et définitif. Au-delà du seuil de contrôle, l'envoi attend une décision de l'équipe.",
  );
  creation(
    '/retraits',
    'Demande un retrait vers une adresse externe',
    corpsRetrait,
    'Le montant est bloqué. Un code est envoyé par email : la demande passe à l\'équipe après sa confirmation.',
  );

  const action = (
    chemin: string,
    resume: string,
    { corps, image, description }: { corps?: z.ZodType; image?: 'corps'; description?: string } = {},
  ) =>
    decrire({
      methode: 'post',
      chemin: `/{reference}${chemin}`,
      resume,
      description,
      acces: 'client',
      parametres: parametresOperation,
      corps,
      image,
      succes: { description: 'Opération à jour.', schema: schemaOperation },
      erreurs: [404, 409, ...(image ? [413 as const] : [])],
    });
  action('/paiement', 'Déclare un paiement ou un envoi de cryptos', {
    corps: corpsPaiement,
    description: "Peut être complété tant que l'équipe n'a pas décidé.",
  });
  action('/preuve', "Joint la capture du paiement d'un achat", { image: 'corps' });
  action('/annulation', "Annule une opération qui attend le client");
  action('/confirmation', 'Confirme un retrait avec le code reçu', { corps: corpsCodeRetrait });
  decrire({
    methode: 'post',
    chemin: '/{reference}/code',
    resume: "Renvoie le code d'un retrait",
    acces: 'client',
    parametres: parametresOperation,
    succes: { description: 'Code envoyé.', schema: schemaRenvoiCode },
    erreurs: [404, 409],
  });

  decrire({
    methode: 'get',
    chemin: '/destinataires',
    resume: 'Liste les derniers destinataires du client',
    acces: 'client',
    succes: { description: 'Du plus récent au plus ancien.', schema: schemaDestinataires },
  });
  decrire({
    methode: 'post',
    chemin: '/destinataires',
    resume: 'Trouve le destinataire d\'un envoi par son adresse email',
    acces: 'client',
    corps: corpsDestinataire,
    succes: { description: 'Destinataire.', schema: schemaDestinataire },
    erreurs: [404],
  });
}
