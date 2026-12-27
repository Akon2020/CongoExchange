import { ErreurMetier } from '../../lib/erreurs';
import { hacherMotDePasse, LONGUEUR_MAXIMALE, manquesMotDePasse } from '../../lib/motDePasse';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import type { Titulaire } from './titulaire';

export class ServiceMotsDePasse {
  constructor(private readonly configuration: ServiceConfiguration) {}

  /** Refuse un mot de passe trop faible, en citant le champ et chaque règle non respectée. */
  async valider(type: Titulaire['type'], motDePasse: string, champ = 'motDePasse'): Promise<void> {
    const longueurMinimale = await this.configuration.lire(
      type === 'client' ? 'motDePasse.longueurMinimaleClient' : 'motDePasse.longueurMinimaleEquipe',
    );
    const manques =
      motDePasse.length > LONGUEUR_MAXIMALE
        ? [`${LONGUEUR_MAXIMALE} caractères maximum`]
        : manquesMotDePasse(motDePasse, { longueurMinimale, caractereSpecial: type === 'equipe' });
    if (manques.length > 0) {
      throw new ErreurMetier(422, 'MOT_DE_PASSE_TROP_FAIBLE', 'Le mot de passe est trop faible.', {
        details: { champs: { [champ]: manques } },
      });
    }
  }

  async validerEtHacher(type: Titulaire['type'], motDePasse: string, champ?: string): Promise<string> {
    await this.valider(type, motDePasse, champ);
    return hacherMotDePasse(motDePasse);
  }
}
