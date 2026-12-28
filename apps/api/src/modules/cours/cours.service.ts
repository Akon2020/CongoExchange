import { Op, QueryTypes, type Sequelize } from 'sequelize';
import { CoursCrypto, Cryptomonnaie } from '../../db/models';
import { arrondir, estSuperieur } from '../../lib/argent';
import { ErreurTache } from '../taches/taches.service';
import type { FournisseurCours } from './fournisseurCours';

const HEURE = 3_600_000;
/** Un cours par heure au-delà de deux jours, un par jour au-delà de cent jours : assez pour les graphiques. */
const PALIERS = [
  { ageMs: 48 * HEURE, secondes: 3600 },
  { ageMs: 100 * 24 * HEURE, secondes: 86_400 },
];

export interface PointCours {
  idCrypto: string;
  dateCours: Date;
  prixUsd: string;
}

const facultatif = (valeur: string | null, decimales: number) => valeur && arrondir(valeur, decimales);

/** Cours des cryptos : collecte auprès du fournisseur, lecture et allègement de l'historique. */
export class ServiceCours {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly fournisseur?: FournisseurCours,
  ) {}

  async actualiser(): Promise<void> {
    if (!this.fournisseur) throw new ErreurTache('Aucun fournisseur de cours : renseigner COURS_FOURNISSEUR');
    const cryptos = await Cryptomonnaie.findAll({ where: { identifiantCours: { [Op.ne]: null } } });
    if (cryptos.length === 0) return;
    const lus = await this.fournisseur.lire(cryptos.map(({ identifiantCours }) => identifiantCours ?? ''));
    const parIdentifiant = new Map(lus.map((cours) => [cours.identifiant, cours]));
    const derniers = new Map((await this.lireDerniers()).map((cours) => [cours.idCrypto, cours.dateCours]));

    const lignes = cryptos.flatMap(({ idCrypto, identifiantCours }) => {
      const cours = parIdentifiant.get(identifiantCours ?? '');
      const dernier = derniers.get(idCrypto);
      if (!cours || (dernier && dernier >= cours.dateCours)) return [];
      const variation = facultatif(cours.variation24h, 3);
      return {
        idCrypto,
        prixUsd: arrondir(cours.prixUsd, 18),
        // La colonne s'arrête à 999,999 % : au-delà, la variation est inconnue plutôt que fausse.
        variation24h: variation && estSuperieur('1000', variation) ? variation : null,
        volume24hUsd: facultatif(cours.volume24hUsd, 2),
        capitalisationUsd: facultatif(cours.capitalisationUsd, 2),
        plusHaut24hUsd: facultatif(cours.plusHaut24hUsd, 18),
        plusBas24hUsd: facultatif(cours.plusBas24hUsd, 18),
        rangCapitalisation: cours.rangCapitalisation,
        dateCours: cours.dateCours,
      };
    });
    await CoursCrypto.bulkCreate(lignes);

    const absents = cryptos.filter(({ identifiantCours }) => !parIdentifiant.has(identifiantCours ?? ''));
    if (absents.length > 0) {
      throw new ErreurTache(`Cours absents chez le fournisseur : ${absents.map(({ symbole }) => symbole).join(', ')}`);
    }
  }

  /** Dernier cours connu de chaque crypto. */
  async lireDerniers(): Promise<CoursCrypto[]> {
    return this.sequelize.query(
      `SELECT k.* FROM cryptomonnaies c
       JOIN LATERAL (
         SELECT * FROM coursCrypto WHERE idCrypto = c.idCrypto ORDER BY dateCours DESC, idCours DESC LIMIT 1
       ) k ON TRUE`,
      { model: CoursCrypto, mapToModel: true },
    );
  }

  /** Dernier cours de chaque intervalle depuis `debut`, du plus ancien au plus récent. */
  async echantillonner(debut: Date, secondes: number, idCrypto?: string): Promise<PointCours[]> {
    const lignes = await this.sequelize.query<PointCours>(
      `WITH dernieres AS (
         SELECT idCrypto, MAX(dateCours) AS dateCours FROM coursCrypto
         WHERE dateCours >= :debut ${idCrypto ? 'AND idCrypto = :idCrypto' : ''}
         GROUP BY idCrypto, FLOOR(UNIX_TIMESTAMP(dateCours) / :secondes)
       )
       SELECT k.idCrypto, k.dateCours, k.prixUsd
       FROM dernieres d JOIN coursCrypto k ON k.idCrypto = d.idCrypto AND k.dateCours = d.dateCours
       ORDER BY k.idCrypto, k.dateCours`,
      { type: QueryTypes.SELECT, replacements: { debut, secondes, idCrypto } },
    );
    return lignes.map((ligne) => ({ ...ligne, idCrypto: String(ligne.idCrypto) }));
  }

  async alleger(maintenant = new Date()): Promise<void> {
    for (const { ageMs, secondes } of PALIERS) {
      await this.sequelize.query(
        `DELETE k FROM coursCrypto k
         JOIN (
           SELECT idCrypto, FLOOR(UNIX_TIMESTAMP(dateCours) / :secondes) AS intervalle, MAX(idCours) AS idGarde
           FROM coursCrypto WHERE dateCours < :limite GROUP BY idCrypto, intervalle
         ) g ON g.idCrypto = k.idCrypto AND g.intervalle = FLOOR(UNIX_TIMESTAMP(k.dateCours) / :secondes)
         WHERE k.dateCours < :limite AND k.idCours <> g.idGarde`,
        { replacements: { limite: new Date(maintenant.getTime() - ageMs), secondes } },
      );
    }
  }
}
