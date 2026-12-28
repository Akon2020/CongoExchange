import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import {
  corpsCodeNumero,
  corpsCompteMobileMoney,
  parametresCompteMobileMoney,
  schemaCodeNumero,
  schemaComptesMobileMoney,
} from './comptesMobileMoney.schema';

export function documenterComptesMobileMoney(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/comptes-mobile-money', 'Comptes Mobile Money');
  const succes = { description: 'Comptes du client, celui par défaut en premier.', schema: schemaComptesMobileMoney };
  decrire({ methode: 'get', chemin: '', resume: 'Liste les comptes Mobile Money du client', acces: 'client', succes });
  decrire({
    methode: 'post',
    chemin: '/codes',
    resume: 'Envoie le code qui confirme un nouveau numéro',
    description: 'Le code part par email tant que les SMS ne sont pas disponibles.',
    acces: 'client',
    corps: corpsCodeNumero,
    succes: { description: 'Code envoyé.', schema: schemaCodeNumero },
    erreurs: [409],
  });
  decrire({
    methode: 'post',
    chemin: '',
    resume: 'Ajoute un numéro, avec le code reçu',
    description: 'Le titulaire est le client : le compte Mobile Money doit être à son nom.',
    acces: 'client',
    corps: corpsCompteMobileMoney,
    succes: { ...succes, statut: 201 },
    erreurs: [409, 410],
  });
  decrire({
    methode: 'post',
    chemin: '/{idCompteMobileMoney}/par-defaut',
    resume: 'Choisit le compte proposé par défaut',
    acces: 'client',
    parametres: parametresCompteMobileMoney,
    succes,
    erreurs: [404],
  });
  decrire({
    methode: 'delete',
    chemin: '/{idCompteMobileMoney}',
    resume: 'Retire un compte Mobile Money',
    acces: 'client',
    parametres: parametresCompteMobileMoney,
    succes,
    erreurs: [404],
  });
}
