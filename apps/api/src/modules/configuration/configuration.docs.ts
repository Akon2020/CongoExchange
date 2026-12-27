import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import {
  schemaConfigurationPublique,
  schemaCryptos,
  schemaDevises,
  schemaNiveaux,
  schemaPays,
} from './configuration.schema';

export function documenterConfiguration(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1', 'Configuration publique');
  decrire({
    methode: 'get',
    chemin: '/config/public',
    resume: 'Lit les paramètres publics, par clé, et les dernières versions mobiles',
    description:
      "Sous `mobile.versionMinimale`, l'application est bloquée. Si `mobile.miseAJourForcee` vaut vrai, " +
      'toute version plus ancienne que la dernière est bloquée ; sinon la mise à jour est proposée.',
    succes: { description: 'Paramètres et versions.', schema: schemaConfigurationPublique },
  });
  decrire({
    methode: 'get',
    chemin: '/pays',
    resume: 'Liste les pays servis et leurs opérateurs Mobile Money',
    succes: { description: "Pays, dans l'ordre d'affichage.", schema: schemaPays },
  });
  decrire({
    methode: 'get',
    chemin: '/devises',
    resume: 'Liste les devises et leur taux en vigueur',
    succes: { description: 'Devises.', schema: schemaDevises },
  });
  decrire({
    methode: 'get',
    chemin: '/cryptos',
    resume: 'Liste les cryptos proposées, leurs opérations et leurs réseaux',
    description: 'Un réseau dont `estActif` vaut faux est annoncé, mais ne peut pas être utilisé.',
    succes: { description: "Cryptos, dans l'ordre d'affichage.", schema: schemaCryptos },
  });
  decrire({
    methode: 'get',
    chemin: '/niveaux-verification',
    resume: "Liste les niveaux de vérification d'identité et leurs plafonds",
    succes: { description: 'Niveaux.', schema: schemaNiveaux },
  });
}
