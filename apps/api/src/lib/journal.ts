import pino, { type DestinationStream, type Logger } from 'pino';
import { BaseError } from 'sequelize';
import type { Env } from '../config/env';

export type Journal = Logger;

const CHAMPS_MASQUES = [
  'motDePasse',
  'motDePasseHash',
  'motDePasseActuel',
  'nouveauMotDePasse',
  'jeton',
  'jetonAcces',
  'jetonRafraichissement',
  'jetonEtape',
  'secret',
  'codeVerification',
  'codesSecours',
  'email',
  'telephone',
  'numero',
  'adresse',
  'authorization',
  'cookie',
];

/** Les erreurs SQL citent les valeurs saisies (requête, doublon) : seuls le type, le code et la pile sont gardés. */
function serialiserErreur(erreur: unknown): unknown {
  if (!(erreur instanceof BaseError)) {
    return erreur instanceof Error
      ? { type: erreur.name, message: erreur.message, pile: erreur.stack }
      : { type: typeof erreur };
  }
  const origine = 'original' in erreur ? erreur.original : undefined;
  return {
    type: erreur.name,
    code: origine instanceof Error && 'code' in origine ? origine.code : undefined,
    pile: erreur.stack?.split('\n').filter((ligne) => /^\s+at /.test(ligne)).join('\n'),
  };
}

export function creerJournal(
  { NIVEAU_JOURNAL }: Pick<Env, 'NIVEAU_JOURNAL'>,
  destination?: DestinationStream,
): Journal {
  const options = {
    level: NIVEAU_JOURNAL,
    base: { application: 'api' },
    timestamp: pino.stdTimeFunctions.isoTime,
    serializers: { err: serialiserErreur },
    redact: {
      paths: CHAMPS_MASQUES.flatMap((champ) => [champ, `*.${champ}`]),
      censor: '[masqué]',
    },
  };
  return destination ? pino(options, destination) : pino(options);
}
