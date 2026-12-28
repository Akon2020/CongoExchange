import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import type { z } from '../../lib/zod';
import { parametresOperation } from './operations.schema';
import {
  corpsControles,
  corpsDiffusion,
  corpsPrecision,
  corpsPriseEnCharge,
  corpsRejet,
  corpsValidationOrdre,
  requeteEnvois,
  requeteOrdres,
  requeteResume,
  requeteRetraits,
  schemaEnvoi,
  schemaEnvois,
  schemaOrdre,
  schemaOrdres,
  schemaResumeEnvois,
  schemaResumeOrdres,
  schemaResumeRetraits,
  schemaRetrait,
  schemaRetraits,
} from './suivi.schema';

interface Famille {
  prefixe: string;
  etiquette: string;
  voir: string;
  liste: { resume: string; requete: z.ZodObject; schema: z.ZodType };
  chiffres: { requete?: z.ZodObject; schema: z.ZodType };
  detail: z.ZodType;
}

interface Action {
  chemin: string;
  resume: string;
  permission: string;
  corps?: z.ZodType;
  image?: 'corps';
  description?: string;
}

export function documenterSuiviOperations(registre: OpenAPIRegistry): void {
  /** Liste, chiffres et détail se présentent de la même façon pour les trois files. */
  const documenterFamille = ({ prefixe, etiquette, voir, liste, chiffres, detail }: Famille) => {
    const decrire = creerDescripteur(registre, prefixe, etiquette);
    const lecture = { methode: 'get', acces: 'equipe', permission: voir } as const;
    decrire({
      ...lecture,
      chemin: '',
      resume: liste.resume,
      description: "Une file va de la plus ancienne à la plus récente ; un historique, dans l'autre sens.",
      requete: liste.requete,
      succes: { description: 'Une page.', schema: liste.schema },
    });
    decrire({
      ...lecture,
      chemin: '/resume',
      resume: 'Lit les chiffres de la file',
      requete: chiffres.requete,
      succes: { description: 'Chiffres.', schema: chiffres.schema },
    });
    decrire({
      ...lecture,
      chemin: '/{reference}',
      resume: 'Lit le détail',
      parametres: parametresOperation,
      succes: { description: 'Détail.', schema: detail },
      erreurs: [404],
    });
    const agir = ({ image, ...action }: Action) =>
      decrire({
        ...action,
        methode: 'post',
        chemin: `/{reference}${action.chemin}`,
        acces: 'equipe',
        image,
        parametres: parametresOperation,
        succes: { description: 'Opération à jour.', schema: detail },
        erreurs: [404, 409, ...(image ? [413 as const] : [])],
      });
    return { decrire, agir };
  };

  const valider = 'ordres.valider';
  const ordres = documenterFamille({
    prefixe: '/v1/ordres',
    etiquette: 'Ordres (équipe)',
    voir: 'ordres.voir',
    liste: { resume: "Liste les achats et les ventes", requete: requeteOrdres, schema: schemaOrdres },
    chiffres: { requete: requeteResume, schema: schemaResumeOrdres },
    detail: schemaOrdre,
  });
  ordres.decrire({
    methode: 'get',
    chemin: '/{reference}/preuve',
    acces: 'equipe',
    permission: valider,
    resume: 'Lit la capture du paiement',
    description: "Chaque lecture est inscrite dans le journal d'audit.",
    parametres: parametresOperation,
    image: 'reponse',
    succes: { description: 'Image.' },
    erreurs: [404],
  });
  ordres.agir({ chemin: '/preuve', permission: valider, resume: "Joint la capture du paiement d'une vente", image: 'corps' });
  ordres.agir({
    chemin: '/prise-en-charge',
    permission: valider,
    resume: "S'assigne un ordre",
    description: "Toute autre action assigne aussi l'ordre. Un ordre assigné à un autre membre est refusé, sauf reprise.",
    corps: corpsPriseEnCharge,
  });
  ordres.agir({ chemin: '/controles', permission: valider, resume: 'Coche ou décoche des contrôles', corps: corpsControles });
  ordres.agir({ chemin: '/precision', permission: valider, resume: 'Demande une précision au client', corps: corpsPrecision });
  ordres.agir({
    chemin: '/rejet',
    permission: valider,
    resume: 'Rejette un ordre',
    description: 'Le client est prévenu par email. Les cryptos bloquées retournent sur son solde.',
    corps: corpsRejet,
  });
  ordres.agir({
    chemin: '/validation',
    permission: valider,
    resume: 'Termine un ordre',
    description: "Exige tous les contrôles. Un paiement ou une transaction déjà utilisé par un autre ordre est refusé.",
    corps: corpsValidationOrdre,
  });

  const retraits = documenterFamille({
    prefixe: '/v1/retraits',
    etiquette: 'Retraits (équipe)',
    voir: 'retraits.voir',
    liste: { resume: 'Liste les retraits', requete: requeteRetraits, schema: schemaRetraits },
    chiffres: { schema: schemaResumeRetraits },
    detail: schemaRetrait,
  });
  retraits.agir({
    chemin: '/validation',
    permission: 'retraits.voir',
    resume: 'Donne la première ou la seconde validation',
    description:
      'La première exige `retraits.validerNiveau1`. La seconde exige `retraits.validerNiveau2` et une autre personne, et `retraits.validerSeuil` au-dessus du seuil.',
  });
  retraits.agir({
    chemin: '/rejet',
    permission: 'retraits.voir',
    resume: 'Rejette un retrait et rend le montant au client',
    description: 'Exige `retraits.validerNiveau1` ou `retraits.validerNiveau2`. Après les deux validations, exige `retraits.validerNiveau2`.',
    corps: corpsRejet,
  });
  retraits.agir({
    chemin: '/diffusion',
    permission: 'retraits.validerNiveau2',
    resume: "Confirme l'envoi des cryptos",
    corps: corpsDiffusion,
  });

  const envois = documenterFamille({
    prefixe: '/v1/envois',
    etiquette: 'Envois entre clients (équipe)',
    voir: 'envois.voir',
    liste: { resume: 'Liste les envois entre clients', requete: requeteEnvois, schema: schemaEnvois },
    chiffres: { requete: requeteResume, schema: schemaResumeEnvois },
    detail: schemaEnvoi,
  });
  const controler = 'envois.controler';
  envois.agir({ chemin: '/deblocage', permission: controler, resume: 'Débloque un envoi : il arrive chez le destinataire' });
  envois.agir({ chemin: '/refus', permission: controler, resume: "Refuse un envoi et rend le montant à l'expéditeur", corps: corpsRejet });
}
