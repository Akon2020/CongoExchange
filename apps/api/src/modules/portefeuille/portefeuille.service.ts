import { Devise, Parrainage, Pays, Utilisateur } from '../../db/models';
import { additionner, arrondir, multiplier, partDeVariation, sontEgaux } from '../../lib/argent';
import { ErreurMetier } from '../../lib/erreurs';
import type { ServiceConsultation } from '../configuration/consultation.service';
import type { ServiceMarches } from '../cours/marches.service';
import type { ServiceRegistre } from '../registre/registre.service';

const DEVISE_REFERENCE = 'USD';

interface Taux {
  code: string;
  decimales: number;
  unitesParUsd: string;
}

const convertir = (montantUsd: string, { unitesParUsd, decimales }: Taux) =>
  arrondir(multiplier(montantUsd, unitesParUsd), decimales);

export class ServicePortefeuille {
  constructor(
    private readonly consultation: ServiceConsultation,
    private readonly marches: ServiceMarches,
    private readonly registre: ServiceRegistre,
  ) {}

  /** Soldes et leur valeur estimée, dans la devise demandée ou celle du client. */
  async lire(idUtilisateur: string, codeDevise?: string) {
    const utilisateur = await Utilisateur.findByPk(idUtilisateur, { rejectOnEmpty: true });
    const [taux, codeLocal, marches, soldes, gains, nombreFilleuls] = await Promise.all([
      this.lireTaux(),
      lireDeviseLocale(utilisateur.idPays),
      this.marches.lister(),
      this.registre.lireSoldesClient(idUtilisateur),
      this.registre.lireGainsParrainage(idUtilisateur, DEVISE_REFERENCE),
      Parrainage.count({ where: { idParrain: idUtilisateur } }),
    ]);
    const devise = codeDevise
      ? exigerTaux(taux, codeDevise)
      : (taux.get(utilisateur.codeDeviseAffichage) ?? exigerTaux(taux, DEVISE_REFERENCE));
    const locale = taux.get(codeLocal);

    const parSymbole = new Map(soldes.map((solde) => [solde.symbole, solde]));
    const actifs = marches.flatMap((marche) => {
      const { disponible = '0', enAttente = '0' } = parSymbole.get(marche.symbole) ?? {};
      const total = additionner(disponible, enAttente);
      const estOuverte = marche.achatActif || marche.venteActive || marche.depotActif || marche.retraitActif;
      return estOuverte || !sontEgaux(total, '0') ? [{ marche, disponible, enAttente, total }] : [];
    });
    const valorises = actifs.map((actif) => {
      const { prixUsd, variation24h } = actif.marche;
      // Un solde nul vaut zéro, même sans cours.
      const valeurUsd = sontEgaux(actif.total, '0') ? '0' : prixUsd && multiplier(actif.total, prixUsd);
      const variationUsd = valeurUsd && variation24h ? partDeVariation(valeurUsd, variation24h) : '0';
      return { ...actif, valeurUsd, variationUsd };
    });
    const totalUsd = additionner(...valorises.map(({ valeurUsd }) => valeurUsd ?? '0'));

    return {
      codeDevise: devise.code,
      valeurTotale: convertir(totalUsd, devise),
      variation24h: convertir(additionner(...valorises.map(({ variationUsd }) => variationUsd)), devise),
      estComplete: valorises.every(({ valeurUsd }) => valeurUsd !== null),
      equivalentLocal:
        locale && locale.code !== devise.code
          ? { codeDevise: locale.code, valeurTotale: convertir(totalUsd, locale) }
          : null,
      gainsParrainage: { codeDevise: DEVISE_REFERENCE, montant: gains, nombreFilleuls },
      actifs: valorises.map(({ marche, disponible, enAttente, valeurUsd }) => ({
        symbole: marche.symbole,
        nom: marche.nom,
        decimales: marche.decimales,
        disponible,
        enAttente,
        prixUsd: marche.prixUsd,
        dateCours: marche.dateCours,
        valeur: valeurUsd && convertir(valeurUsd, devise),
      })),
    };
  }

  /** Une devise d'affichage doit être active et avoir un taux. */
  async verifierDevise(codeDevise: string): Promise<void> {
    exigerTaux(await this.lireTaux(), codeDevise);
  }

  private async lireTaux(): Promise<Map<string, Taux>> {
    const devises = await this.consultation.listerDevisesPubliques();
    return new Map(
      devises.flatMap(({ code, decimales, unitesParUsd }) =>
        unitesParUsd ? [[code, { code, decimales, unitesParUsd }] as const] : [],
      ),
    );
  }
}

async function lireDeviseLocale(idPays: string): Promise<string> {
  const { idDeviseLocale } = await Pays.findByPk(idPays, { rejectOnEmpty: true });
  return (await Devise.findByPk(idDeviseLocale, { rejectOnEmpty: true })).code;
}

function exigerTaux(taux: Map<string, Taux>, code: string): Taux {
  const trouve = taux.get(code);
  if (!trouve) throw new ErreurMetier(422, 'DEVISE_INDISPONIBLE', "Cette devise n'est pas disponible.");
  return trouve;
}
