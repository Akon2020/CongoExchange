import { describe, expect, it } from 'vitest';
import { lirePrecision, listerEtapes } from '@/components/client/operations/etapes';
import { listerEtapesOrdre } from '@/components/admin/operations/etapesOrdre';
import type { DetailOperation, Ordre } from '@/lib/api/services';
import { ressembleAdresse } from '@/lib/adresses';
import { estSuperieur } from '@/lib/format';

type Etape = DetailOperation['etapes'][number];
const etape = (statut: Etape['statut'], complement: Partial<Etape> = {}): Etape => ({
  ...{ statut, auteur: 'client', commentaire: null, date: '2026-12-28T09:00:00.000Z' },
  ...complement,
});
const etapeEquipe = (statut: Etape['statut'], membre: string | null = null): Ordre['etapes'][number] => ({
  ...etape(statut, { auteur: membre ? 'membre' : 'client' }),
  membre,
});
const lister = (type: DetailOperation['type'], statut: Etape['statut'], ...etapes: Etape[]) =>
  listerEtapes({ type, statut, etapes }).map((e) => `${e.statut}:${e.etat}`);

describe("étapes d'une opération", () => {
  it("annoncent la suite tant que rien n'est fini", () => {
    expect(
      lister('achat', 'paiementDeclare', etape('initie'), etape('enAttentePaiement'), etape('paiementDeclare')),
    ).toEqual(['initie:faite', 'paiementDeclare:enCours', 'enVerification:aVenir', 'termine:aVenir']);
    expect(lister('vente', 'enVerification', etape('initie'), etape('enVerification'))).toEqual([
      'initie:faite',
      'enVerification:enCours',
      'termine:aVenir',
    ]);
    expect(lister('envoi', 'enVerification', etape('initie'), etape('enVerification')).at(-1)).toBe('termine:aVenir');
  });

  it("s'arrêtent à la fin, réussie ou non", () => {
    expect(lister('conversion', 'termine', etape('initie'), etape('termine'))).toEqual([
      'initie:faite',
      'termine:faite',
    ]);
    expect(lister('achat', 'annule', etape('initie'), etape('enAttentePaiement'), etape('annule'))).toEqual([
      'initie:faite',
      'annule:echec',
    ]);
  });

  it("ne comptent pas un message de l'équipe comme une étape", () => {
    const message = etape('enVerification', { auteur: 'membre', commentaire: 'Capture illisible.' });
    const etapes = [etape('initie'), etape('enVerification', { auteur: 'membre' }), message];
    expect(lister('achat', 'enVerification', ...etapes)).toHaveLength(3);
    expect(lirePrecision({ type: 'achat', statut: 'enVerification', etapes })).toBe('Capture illisible.');
    expect(lirePrecision({ type: 'achat', statut: 'enVerification', etapes: etapes.slice(0, 2) })).toBeNull();
    expect(lirePrecision({ type: 'achat', statut: 'termine', etapes })).toBeNull();
  });
});

describe('saisie', () => {
  it('compare des montants sans nombre flottant', () => {
    expect(estSuperieur('100.000000000000000001', '100')).toBe(true);
    expect(estSuperieur('100', '100.00')).toBe(false);
    expect(estSuperieur('9', '10')).toBe(false);
    expect(estSuperieur('0.1', '0.09')).toBe(true);
    expect(estSuperieur('0.09', '0.1')).toBe(false);
  });

  it("reconnaît la forme d'une adresse", () => {
    expect(ressembleAdresse('TRC20', 'TQn9Y2khEsLJW1ChVWFMSMeRDow5Kx7LpD')).toBe(true);
    expect(ressembleAdresse('TRC20', '0x52908400098527886E0F7030069857D2E4169EE7')).toBe(false);
    expect(ressembleAdresse('BEP20', '0x52908400098527886E0F7030069857D2E4169EE7')).toBe(true);
  });
});

describe("historique d'un ordre vu par l'équipe", () => {
  const responsable = { idMembre: '1', nom: 'Jonas K.' };
  const base = [etapeEquipe('initie'), etapeEquipe('enAttentePaiement'), etapeEquipe('paiementDeclare')];

  it('nomme le responsable, garde les messages et annonce la suite', () => {
    const etapes = [
      ...base,
      etapeEquipe('enVerification', 'Grâce M.'),
      { ...etapeEquipe('enVerification', 'Jonas K.'), commentaire: 'Capture floue.' },
    ];
    const lignes = listerEtapesOrdre({ statut: 'enVerification', etapes, assigneA: responsable });
    expect(lignes.map(({ cle, etat }) => `${cle}:${etat}`)).toEqual([
      'initie:faite',
      'paiementDeclare:faite',
      'assigne:faite',
      'precision:enCours',
      'validation:aVenir',
      'fin:aVenir',
    ]);
    expect(lignes[2]?.membre).toBe('Jonas K.');
    expect(lignes[3]?.commentaire).toBe('Capture floue.');
  });

  it("s'arrête à un rejet", () => {
    const etapes = [...base, etapeEquipe('enVerification', 'Jonas K.'), etapeEquipe('echoue', 'Jonas K.')];
    const lignes = listerEtapesOrdre({ statut: 'echoue', etapes, assigneA: responsable });
    expect(lignes.at(-1)).toMatchObject({ cle: 'echoue', etat: 'echec' });
  });
});
