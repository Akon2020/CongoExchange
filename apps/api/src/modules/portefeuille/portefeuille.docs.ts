import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import { requetePortefeuille, schemaPortefeuille } from './portefeuille.schema';

export function documenterPortefeuille(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/portefeuille', 'Portefeuille');
  decrire({
    methode: 'get',
    chemin: '',
    resume: 'Lit les soldes du client et leur valeur estimée',
    description: 'Contient les cryptos ouvertes à une opération, même sans solde, et toute crypto détenue.',
    acces: 'client',
    requete: requetePortefeuille,
    succes: { description: 'Portefeuille.', schema: schemaPortefeuille },
  });
}
