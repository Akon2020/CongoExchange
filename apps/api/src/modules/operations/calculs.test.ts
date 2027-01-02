import { STATUTS_OPERATION, TYPES_OPERATION } from '../../db/models';
import { additionner, oppose, sontEgaux } from '../../lib/argent';
import type { LigneRegistre } from '../registre/registre.service';
import { calculerAchat, calculerConversion, calculerEnvoi, calculerRetrait, calculerVente } from './calculs';
import {
  bloquer,
  debloquer,
  mouvementAchat,
  mouvementConversion,
  mouvementEnvoi,
  mouvementAjustement,
  mouvementRemboursement,
  mouvementRetrait,
  mouvementVente,
} from './mouvements';
import { estFinal, estTransitionPermise } from './transitions';

describe('montants, avec les exemples des maquettes', () => {
  it("ajoute les frais d'un achat et arrondit la crypto vers le bas", () => {
    expect(calculerAchat({ montantFiat: '50', cours: '1', pourcentage: '5', decimales: 6 })).toEqual({
      montantFiat: '50',
      montantCrypto: '50',
      montantFrais: '2.5',
      montantTotal: '52.5',
    });
    const btc = calculerAchat({ montantFiat: '49.34', cours: '44822', pourcentage: '5', decimales: 8 });
    expect(btc).toMatchObject({ montantCrypto: '0.00110079', montantFrais: '2.47', montantTotal: '51.81' });
  });

  it("déduit les frais d'une vente du paiement", () => {
    expect(calculerVente({ montantCrypto: '10', cours: '1', pourcentage: '3' })).toEqual({
      montantFrais: '0.3',
      montantFiat: '9.7',
      montantTotal: '10',
    });
    expect(calculerVente({ montantCrypto: '120', cours: '1', pourcentage: '3' }).montantFiat).toBe('116.4');
    expect(calculerVente({ montantCrypto: '10', cours: '0.9999', pourcentage: '0' })).toMatchObject({
      montantFrais: '0',
      montantFiat: '9.99',
    });
  });

  it("déduit les frais d'une conversion du montant converti", () => {
    const calcul = calculerConversion({
      montantCrypto: '25',
      cours: '1',
      coursCible: '44822',
      pourcentage: '1',
      decimales: 6,
      decimalesCible: 8,
    });
    expect(calcul).toEqual({
      montantFrais: '0.25',
      montantCible: '0.00055218',
      tauxConversion: '0.000022310472535808',
      montantTotal: '25',
    });
  });

  it("ajoute les frais d'un envoi", () => {
    expect(calculerEnvoi({ montantCrypto: '20', pourcentage: '2', decimales: 6 })).toEqual({
      montantFrais: '0.4',
      montantTotal: '20.4',
    });
  });

  it.each([
    ['30', '1', '1', '1', '29'],
    ['1200', '1', '1', '12', '1188'],
    ['30', '1', '2', '2', '28'],
    ['30', '0.5', '0.2', '0.5', '29.5'],
  ])('retire %s : minimum %s, réseau %s, frais %s', (montantCrypto, minimum, fraisReseau, frais, recu) => {
    expect(calculerRetrait({ montantCrypto, pourcentage: '1', decimales: 6, minimum, fraisReseau })).toEqual({
      montantFrais: frais,
      montantRecu: recu,
      montantTotal: montantCrypto,
    });
  });
});

describe('mouvements du registre', () => {
  const client = { idUtilisateur: '7', idCrypto: '1' };
  const ordre = { ...client, montantCrypto: '50', codeDevise: 'USD', idCompteMarchand: '3', montantFrais: '2.5' };
  const envoi = { ...client, idDestinataire: '8', montantCrypto: '20', montantFrais: '0.4', montantTotal: '20.4' };
  const conversion = { ...client, montantCrypto: '25', montantFrais: '0.25', idCryptoCible: '2', montantCible: '0.0005' };

  const effet = (lignes: LigneRegistre[], choisir: (ligne: LigneRegistre) => boolean) =>
    additionner(...lignes.filter(choisir).map(({ sens, montant }) => (sens === 'credit' ? montant : oppose(montant))));
  const sur = (type: string, idUtilisateur?: string) => ({ compte }: LigneRegistre) =>
    compte.type === type && (!idUtilisateur || ('idUtilisateur' in compte && compte.idUtilisateur === idUtilisateur));

  it.each<[string, LigneRegistre[]]>([
    ['blocage', bloquer(client, '30')],
    ['déblocage', debloquer(client, '30')],
    ['achat vers le portefeuille', mouvementAchat({ ...ordre, montantTotal: '52.5', versPortefeuille: true })],
    ['achat vers une adresse', mouvementAchat({ ...ordre, montantTotal: '52.5', versPortefeuille: false })],
    ['achat sans frais', mouvementAchat({ ...ordre, montantFrais: '0', montantTotal: '50', versPortefeuille: true })],
    ['vente du portefeuille', mouvementVente({ ...ordre, montantPaye: '47.5', depuisPortefeuille: true })],
    ['vente reçue', mouvementVente({ ...ordre, montantPaye: '47.5', depuisPortefeuille: false })],
    ['conversion', mouvementConversion(conversion)],
    ['envoi', mouvementEnvoi({ ...envoi, estBloque: false })],
    ['envoi contrôlé', mouvementEnvoi({ ...envoi, estBloque: true })],
    ['retrait', mouvementRetrait({ ...client, montantTotal: '30', montantFrais: '1' })],
    ['remboursement', mouvementRemboursement('52.5', { codeDevise: 'USD', idCompteMarchand: '3' })],
    ['remboursement en crypto', mouvementRemboursement('40', { idCrypto: '1' })],
    ['solde crédité', mouvementAjustement({ ...client, sens: 'credit', montant: '2.5' })],
    ['solde débité', mouvementAjustement({ ...client, sens: 'debit', montant: '2.5' })],
  ])('équilibre chaque unité : %s', (_nom, lignes) => {
    const unites = new Set(lignes.map(({ compte }) => ('codeDevise' in compte ? compte.codeDevise : compte.idCrypto)));
    for (const unite of unites) {
      const total = effet(lignes, ({ compte }) => ('codeDevise' in compte ? compte.codeDevise : compte.idCrypto) === unite);
      expect(sontEgaux(total, '0')).toBe(true);
    }
    expect(lignes.every(({ montant }) => Number(montant) > 0)).toBe(true);
  });

  it('porte chaque montant sur le bon compte', () => {
    const achat = mouvementAchat({ ...ordre, montantTotal: '52.5', versPortefeuille: true });
    expect(effet(achat, sur('clientDisponible'))).toBe('50');
    expect(effet(achat, sur('reserveMobileMoney'))).toBe('-52.5');
    const externe = mouvementAchat({ ...ordre, montantTotal: '52.5', versPortefeuille: false });
    expect(effet(externe, sur('clientDisponible'))).toBe('0');
    expect(effet(externe, sur('reserveCrypto'))).toBe('50');
    const vente = mouvementVente({ ...ordre, montantPaye: '47.5', depuisPortefeuille: true });
    expect(effet(vente, sur('clientBloque'))).toBe('-50');
    expect(effet(vente, sur('reserveMobileMoney'))).toBe('47.5');
    const transfert = mouvementEnvoi({ ...envoi, estBloque: false });
    expect(effet(transfert, sur('clientDisponible', '7'))).toBe('-20.4');
    expect(effet(transfert, sur('clientDisponible', '8'))).toBe('20');
    expect(effet(mouvementRetrait({ ...client, montantTotal: '30', montantFrais: '1' }), sur('reserveCrypto'))).toBe('29');
    expect(effet(mouvementRemboursement('40', { idCrypto: '1' }), sur('attente'))).toBe('0');
    for (const [sens, solde] of [['credit', '2.5'], ['debit', '-2.5']] as const) {
      const ajustement = mouvementAjustement({ ...client, sens, montant: '2.5' });
      expect(effet(ajustement, sur('clientDisponible'))).toBe(solde);
    }
  });
});

describe('machine à états', () => {
  const permises = (type: (typeof TYPES_OPERATION)[number]) =>
    STATUTS_OPERATION.flatMap((avant) =>
      STATUTS_OPERATION.filter((apres) => estTransitionPermise(type, avant, apres)).map((apres) => `${avant} > ${apres}`),
    );

  it('ne permet que les changements prévus', () => {
    const paiement = [
      'enAttentePaiement > paiementDeclare',
      'enAttentePaiement > annule',
      'paiementDeclare > enVerification',
      'paiementDeclare > termine',
      'paiementDeclare > echoue',
      'enVerification > termine',
      'enVerification > echoue',
    ];
    expect(permises('achat')).toEqual(['initie > enAttentePaiement', ...paiement]);
    expect(permises('vente')).toEqual(['initie > enAttentePaiement', 'initie > enVerification', ...paiement]);
    expect(permises('conversion')).toEqual(['initie > termine']);
    expect(permises('envoi')).toEqual([
      'initie > enVerification',
      'initie > termine',
      'enVerification > termine',
      'enVerification > echoue',
    ]);
    expect(permises('retrait')).toEqual([
      'initie > enVerification',
      'initie > annule',
      'enVerification > enTraitement',
      'enVerification > echoue',
      'enTraitement > termine',
      'enTraitement > echoue',
    ]);
    expect(permises('depot')).toEqual([]);
  });

  it('ne quitte jamais un statut final', () => {
    const finaux = STATUTS_OPERATION.filter(estFinal);
    expect(finaux).toEqual(['termine', 'confirme', 'echoue', 'annule']);
    for (const type of TYPES_OPERATION) {
      expect(permises(type).some((transition) => finaux.some((statut) => transition.startsWith(`${statut} >`)))).toBe(false);
    }
  });
});
