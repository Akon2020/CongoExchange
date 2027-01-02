import { estSuperieur, soustraire } from '../../lib/argent';
import type { LigneRegistre, RefCompte } from '../registre/registre.service';

interface Client {
  idUtilisateur: string;
  idCrypto: string;
}

const debit = (compte: RefCompte, montant: string): LigneRegistre => ({ compte, sens: 'debit', montant });
const credit = (compte: RefCompte, montant: string): LigneRegistre => ({ compte, sens: 'credit', montant });
/** Des frais nuls ne s'écrivent pas : le registre n'accepte que des montants positifs. */
const sansZero = (lignes: LigneRegistre[]) => lignes.filter(({ montant }) => estSuperieur(montant, '0'));

const disponible = ({ idUtilisateur, idCrypto }: Client): RefCompte => ({ type: 'clientDisponible', idUtilisateur, idCrypto });
const bloque = ({ idUtilisateur, idCrypto }: Client): RefCompte => ({ type: 'clientBloque', idUtilisateur, idCrypto });
/** Position de la plateforme : ce qu'elle cède ou acquiert quand un client achète, vend ou convertit. */
const position = (idCrypto: string): RefCompte => ({ type: 'compensation', idCrypto });
const reserve = (idCrypto: string): RefCompte => ({ type: 'reserveCrypto', idCrypto });

export const bloquer = (client: Client, montant: string): LigneRegistre[] => [
  debit(disponible(client), montant),
  credit(bloque(client), montant),
];

export const debloquer = (client: Client, montant: string): LigneRegistre[] => [
  debit(bloque(client), montant),
  credit(disponible(client), montant),
];

interface Ordre extends Client {
  montantCrypto: string;
  codeDevise: string;
  idCompteMarchand: string;
  montantFrais: string;
}

/** Le paiement entre sur le compte marchand. Les cryptos vont au client, ou quittent la réserve vers son adresse. */
export function mouvementAchat(o: Ordre & { montantTotal: string; versPortefeuille: boolean }): LigneRegistre[] {
  const { codeDevise, idCompteMarchand, idCrypto, montantCrypto, montantFrais, montantTotal } = o;
  return sansZero([
    debit({ type: 'reserveMobileMoney', codeDevise, idCompteMarchand }, montantTotal),
    credit({ type: 'compensation', codeDevise }, soustraire(montantTotal, montantFrais)),
    credit({ type: 'revenusFrais', codeDevise }, montantFrais),
    debit(position(idCrypto), montantCrypto),
    credit(o.versPortefeuille ? disponible(o) : reserve(idCrypto), montantCrypto),
  ]);
}

/** Les cryptos viennent du solde bloqué du client, ou entrent dans la réserve. Le paiement sort du compte marchand. */
export function mouvementVente(o: Ordre & { montantPaye: string; depuisPortefeuille: boolean }): LigneRegistre[] {
  const { codeDevise, idCompteMarchand, idCrypto, montantCrypto, montantFrais, montantPaye } = o;
  return sansZero([
    debit(o.depuisPortefeuille ? bloque(o) : reserve(idCrypto), montantCrypto),
    credit(position(idCrypto), montantCrypto),
    credit({ type: 'reserveMobileMoney', codeDevise, idCompteMarchand }, montantPaye),
    credit({ type: 'revenusFrais', codeDevise }, montantFrais),
    debit({ type: 'compensation', codeDevise }, montantPaye),
    debit({ type: 'compensation', codeDevise }, montantFrais),
  ]);
}

interface Conversion extends Client {
  montantCrypto: string;
  montantFrais: string;
  idCryptoCible: string;
  montantCible: string;
}

export function mouvementConversion(c: Conversion): LigneRegistre[] {
  const { idUtilisateur, idCrypto, idCryptoCible, montantCrypto, montantFrais, montantCible } = c;
  return sansZero([
    debit(disponible(c), montantCrypto),
    credit(position(idCrypto), soustraire(montantCrypto, montantFrais)),
    credit({ type: 'revenusFrais', idCrypto }, montantFrais),
    debit(position(idCryptoCible), montantCible),
    credit(disponible({ idUtilisateur, idCrypto: idCryptoCible }), montantCible),
  ]);
}

interface Envoi extends Client {
  idDestinataire: string;
  montantCrypto: string;
  montantFrais: string;
  montantTotal: string;
  estBloque: boolean;
}

export function mouvementEnvoi(e: Envoi): LigneRegistre[] {
  const { idCrypto, idDestinataire, montantCrypto, montantFrais, montantTotal } = e;
  return sansZero([
    debit(e.estBloque ? bloque(e) : disponible(e), montantTotal),
    credit(disponible({ idUtilisateur: idDestinataire, idCrypto }), montantCrypto),
    credit({ type: 'revenusFrais', idCrypto }, montantFrais),
  ]);
}

export function mouvementRetrait(r: Client & { montantTotal: string; montantFrais: string }): LigneRegistre[] {
  const { idCrypto, montantTotal, montantFrais } = r;
  return sansZero([
    debit(bloque(r), montantTotal),
    credit(reserve(idCrypto), soustraire(montantTotal, montantFrais)),
    credit({ type: 'revenusFrais', idCrypto }, montantFrais),
  ]);
}

/**
 * L'argent reçu en trop n'était rattaché à aucune opération : il entre dans le registre, puis en ressort vers le
 * client. Les soldes ne changent pas, mais les deux mouvements restent visibles.
 */
export function mouvementRemboursement(
  montant: string,
  origine: { codeDevise: string; idCompteMarchand: string } | { idCrypto: string },
): LigneRegistre[] {
  const fonds: RefCompte =
    'idCrypto' in origine ? reserve(origine.idCrypto) : { type: 'reserveMobileMoney', ...origine };
  const attente: RefCompte =
    'idCrypto' in origine
      ? { type: 'attente', idCrypto: origine.idCrypto }
      : { type: 'attente', codeDevise: origine.codeDevise };
  return [debit(fonds, montant), credit(attente, montant), debit(attente, montant), credit(fonds, montant)];
}

/** Correction décidée par l'équipe : la plateforme cède ou reprend les cryptos. */
export function mouvementAjustement(a: Client & { sens: 'credit' | 'debit'; montant: string }): LigneRegistre[] {
  const { idCrypto, montant } = a;
  return a.sens === 'credit'
    ? [debit(position(idCrypto), montant), credit(disponible(a), montant)]
    : [debit(disponible(a), montant), credit(position(idCrypto), montant)];
}
