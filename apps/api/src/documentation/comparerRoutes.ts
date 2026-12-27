import type { Router } from 'express';
import type { ModuleApi } from '../modules';
import type { DocumentOpenApi } from './openapi';

const METHODES = ['get', 'post', 'put', 'patch', 'delete'] as const;

function routesDuRouteur(prefixe: string, routeur: Router): string[] {
  return routeur.stack.flatMap(({ route }) => {
    // Un routeur imbriqué échapperait au contrôle : chaque module déclare un seul routeur plat.
    if (!route) throw new Error(`Le module ${prefixe} contient autre chose que des routes directes.`);
    const chemin = `${prefixe}${route.path === '/' ? '' : route.path}`.replace(/:(\w+)/g, '{$1}');
    const methodes = new Set(route.stack.map((couche) => couche.method));
    return [...methodes].map((methode) => `${methode.toUpperCase()} ${chemin}`);
  });
}

export interface EcartsDocumentation {
  nonDocumentees: string[];
  sansRoute: string[];
}

export function comparerRoutes(modules: ModuleApi[], document: DocumentOpenApi): EcartsDocumentation {
  const reelles = new Set(modules.flatMap(({ prefixe, routeur }) => routesDuRouteur(prefixe, routeur)));
  const documentees = new Set(
    Object.entries(document.paths ?? {}).flatMap(([chemin, operations]) =>
      METHODES.filter((methode) => operations[methode]).map(
        (methode) => `${methode.toUpperCase()} ${chemin}`,
      ),
    ),
  );
  return {
    nonDocumentees: [...reelles].filter((route) => !documentees.has(route)),
    sansRoute: [...documentees].filter((route) => !reelles.has(route)),
  };
}
