import type { Transaction } from 'sequelize';
import { Appareil, EvenementSecurite } from '../../db/models';
import { jetonAleatoire, sha256 } from '../../lib/chiffrement';
import type { InfosRequete } from '../../lib/requete';

export interface AppareilReconnu {
  idAppareil: string;
  /** Valeur à garder par l'appareil. Seule son empreinte est en base. */
  identifiantAppareil: string;
  /** Jamais vu, alors que le compte en connaissait déjà un autre. */
  estNouveau: boolean;
}

/** Appareils connus d'un client : un code par email est demandé sur les autres. */
export class ServiceAppareils {
  async estConnu(idUtilisateur: string, identifiant: string | null): Promise<boolean> {
    if (!identifiant) return false;
    return (await Appareil.count({ where: { idUtilisateur, empreinte: sha256(identifiant) } })) > 0;
  }

  async enregistrer(
    idUtilisateur: string,
    infos: InfosRequete,
    transaction: Transaction,
  ): Promise<AppareilReconnu> {
    const identifiantAppareil = infos.identifiantAppareil ?? jetonAleatoire();
    const empreinte = sha256(identifiantAppareil);
    const { nomAppareil: nom, plateforme } = infos;
    const valeurs = { nom, dateDerniereVue: new Date() };
    const connu = await Appareil.findOne({ where: { idUtilisateur, empreinte }, transaction });
    if (connu) {
      await connu.update(valeurs, { transaction });
      return { idAppareil: connu.idAppareil, identifiantAppareil, estNouveau: false };
    }
    const estPremier = (await Appareil.count({ where: { idUtilisateur }, transaction })) === 0;
    const { idAppareil } = await Appareil.create(
      {
        ...valeurs,
        idUtilisateur,
        empreinte,
        plateforme: plateforme === 'backoffice' ? 'web' : plateforme,
      },
      { transaction },
    );
    if (!estPremier) {
      await EvenementSecurite.create(
        {
          type: 'nouvelAppareil',
          gravite: 'basse',
          idUtilisateur,
          adresseIp: infos.adresseIp,
          details: { nomAppareil: nom },
        },
        { transaction },
      );
    }
    return { idAppareil, identifiantAppareil, estNouveau: !estPremier };
  }
}
