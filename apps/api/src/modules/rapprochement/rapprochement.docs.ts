import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import { COLONNES_RELEVE } from './lectureReleve';
import {
  corpsExplication,
  corpsLitigeReleve,
  parametresLigne,
  parametresReleve,
  requeteImport,
  requeteLignes,
  requeteReleves,
  schemaLignesReleve,
  schemaReleve,
  schemaReleves,
  schemaResumeRapprochement,
} from './rapprochement.schema';

export function documenterRapprochement(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/rapprochements', 'Rapprochement');
  const finance = { acces: 'equipe', permission: 'finance.rapprochement' } as const;
  const releve = { ...finance, parametres: parametresReleve } as const;
  const ligne = { ...finance, methode: 'post', parametres: parametresLigne } as const;
  const aJour = { description: 'Relevé à jour.', schema: schemaReleve };
  decrire({
    ...finance,
    methode: 'get',
    chemin: '',
    resume: 'Liste les relevés importés',
    requete: requeteReleves,
    succes: { description: 'Relevés, du dernier importé au plus ancien.', schema: schemaReleves },
  });
  decrire({
    ...finance,
    methode: 'get',
    chemin: '/resume',
    resume: 'Compte les écarts à traiter',
    succes: { description: 'Compteurs.', schema: schemaResumeRapprochement },
  });
  decrire({
    ...finance,
    methode: 'post',
    chemin: '',
    resume: "Importe le relevé d'une journée",
    description: [
      `Fichier CSV des entrées d'argent, avec les colonnes ${COLONNES_RELEVE.join(', ')} (la dernière est facultative).`,
      "Les dates s'écrivent `2026-06-03 09:15`, à l'heure du compte marchand.",
      "Un nouvel import remplace le précédent tant qu'aucun écart n'est traité.",
    ].join(' '),
    requete: requeteImport,
    csv: 'corps',
    succes: { statut: 201, description: 'Relevé importé et comparé.', schema: schemaReleve },
    erreurs: [409, 413],
  });
  decrire({ ...releve, methode: 'get', chemin: '/{idReleve}', resume: 'Lit un relevé', succes: aJour, erreurs: [404] });
  decrire({
    ...releve,
    methode: 'get',
    chemin: '/{idReleve}/lignes',
    resume: "Liste les lignes d'un relevé",
    requete: requeteLignes,
    succes: { description: 'Lignes.', schema: schemaLignesReleve },
    erreurs: [404],
  });
  decrire({
    ...releve,
    methode: 'get',
    chemin: '/{idReleve}/export',
    resume: 'Exporte les lignes au format CSV',
    csv: 'reponse',
    succes: { description: 'Fichier CSV.' },
    erreurs: [404],
  });
  decrire({
    ...releve,
    methode: 'post',
    chemin: '/{idReleve}/comparaison',
    resume: 'Compare de nouveau avec les ordres validés',
    succes: aJour,
    erreurs: [404, 409],
  });
  decrire({
    ...releve,
    methode: 'post',
    chemin: '/{idReleve}/cloture',
    resume: 'Clôture la journée',
    description: "Refusée tant que la journée continue ou qu'un écart reste sans explication.",
    succes: aJour,
    erreurs: [404, 409],
  });
  decrire({
    ...ligne,
    chemin: '/{idReleve}/lignes/{idLigneReleve}/explication',
    resume: 'Explique un écart',
    corps: corpsExplication,
    succes: aJour,
    erreurs: [404, 409],
  });
  decrire({
    ...ligne,
    chemin: '/{idReleve}/lignes/{idLigneReleve}/litige',
    resume: 'Ouvre un litige pour un écart',
    corps: corpsLitigeReleve,
    succes: { ...aJour, statut: 201 },
    erreurs: [404, 409],
  });
}
