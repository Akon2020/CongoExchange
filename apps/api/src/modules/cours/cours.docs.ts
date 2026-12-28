import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import {
  parametresMarche,
  requeteHistorique,
  schemaFavoris,
  schemaHistorique,
  schemaMarche,
  schemaMarches,
} from './cours.schema';

export function documenterCours(registre: OpenAPIRegistry): void {
  const marches = creerDescripteur(registre, '/v1/marches', 'Marchés');
  marches({
    methode: 'get',
    chemin: '',
    resume: 'Liste les cryptos et leur dernier cours',
    description: 'Une crypto dont aucune opération n\'est ouverte est seulement suivie.',
    succes: { description: "Cryptos, dans l'ordre d'affichage.", schema: schemaMarches },
  });
  marches({
    methode: 'get',
    chemin: '/{symbole}',
    resume: "Lit le cours et les statistiques d'une crypto",
    parametres: parametresMarche,
    succes: { description: 'Crypto et cours.', schema: schemaMarche },
    erreurs: [404],
  });
  marches({
    methode: 'get',
    chemin: '/{symbole}/historique',
    resume: "Lit les cours passés d'une crypto, pour un graphique",
    parametres: parametresMarche,
    requete: requeteHistorique,
    succes: { description: 'Une centaine de points au plus, du plus ancien au plus récent.', schema: schemaHistorique },
    erreurs: [404],
  });

  const favoris = creerDescripteur(registre, '/v1/favoris', 'Marchés');
  favoris({
    methode: 'get',
    chemin: '',
    resume: 'Liste les cryptos favorites',
    acces: 'client',
    succes: { description: 'Symboles.', schema: schemaFavoris },
  });
  favoris({
    methode: 'put',
    chemin: '/{symbole}',
    resume: 'Ajoute une crypto aux favoris',
    acces: 'client',
    parametres: parametresMarche,
    succes: { statut: 204, description: 'Crypto dans les favoris.' },
    erreurs: [404],
  });
  favoris({
    methode: 'delete',
    chemin: '/{symbole}',
    resume: 'Retire une crypto des favoris',
    acces: 'client',
    parametres: parametresMarche,
    succes: { statut: 204, description: 'Crypto absente des favoris.' },
    erreurs: [404],
  });
}
