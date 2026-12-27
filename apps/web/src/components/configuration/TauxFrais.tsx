'use client';

import { ArrowsClockwiseIcon } from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, BoutonTexte } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { useCryptos, useDevises, useParametres } from '@/hooks/useConfiguration';
import { usePermissions } from '@/hooks/useDonnees';
import type { CryptoGestion, DeviseGestion, Parametre } from '@/lib/api/services';
import { formaterDecimal } from '@/lib/format';
import type { Annonce } from './annonces';
import { AttenteDonnees } from './EcranReglages';
import { FormulaireReglages } from './FormulaireReglages';
import { formeParametre, permissionDe, reglageChamp, reglageParametre, uniteTaux, type Reglage } from './reglages';
import { useAfficherValeur, useNommerChamp } from './textes';

const TAUX = 'taux';

/** Une ligne de la grille de frais, et les réglages que son bouton ouvre. */
interface LigneFrais {
  cle: string;
  nom: string;
  frais: string;
  limite: string;
  regle: string;
  reglages: Reglage[];
}

export function TauxFrais() {
  const parametres = useParametres();
  const devises = useDevises();
  const cryptos = useCryptos();
  if (!parametres.data || !devises.data || !cryptos.data) {
    return <AttenteDonnees lectures={[parametres, devises, cryptos]} />;
  }
  return <Grille parametres={parametres.data} devises={devises.data} cryptos={cryptos.data} />;
}

interface Donnees {
  parametres: Parametre[];
  devises: DeviseGestion[];
  cryptos: CryptoGestion[];
}

function useLignesFrais({ parametres, cryptos }: Pick<Donnees, 'parametres' | 'cryptos'>): LigneFrais[] {
  const t = useTranslations('configuration.tauxFrais');
  const { afficher } = useAfficherValeur();
  const nommer = useNommerChamp();
  const lire = (cle: string) => parametres.find((parametre) => parametre.cle === cle);
  const texte = (cle: string) => {
    const parametre = lire(cle);
    return parametre ? afficher(parametre.valeur, { ...formeParametre(parametre), decimales: 0 }) : '';
  };
  // Dans la grille, un minimum rond s'écrit sans décimales : « Minimum 10 USD ».
  const minimum = (valeur: string) => t('minimum', { valeur: valeur.replace(/[,.]00(?=\u00a0)/, '') });
  const reglages = (cles: string[]) =>
    cles.map(lire).flatMap((parametre) => (parametre ? [reglageParametre(parametre)] : []));

  const depots = cryptos.flatMap((crypto) =>
    crypto.reseaux
      .filter(({ estActif }) => crypto.depotActif && estActif)
      .map((reseau): LigneFrais => {
        const { idCryptoReseau, code, depotMinimum, confirmationsRequises } = reseau;
        const champ = (nom: 'depotMinimum' | 'confirmationsRequises', valeur: unknown, unite?: string) =>
          reglageChamp('cryptoReseaux', idCryptoReseau, nom, nommer(nom), valeur, { unite });
        return {
          cle: `depot-${idCryptoReseau}`,
          nom: t('operations.depot', { crypto: crypto.symbole, reseau: code }),
          frais: t('aDefinir'),
          limite: minimum(afficher(depotMinimum, { type: 'montant', unite: crypto.symbole })),
          regle: t('confirmations', { nombre: confirmationsRequises }),
          reglages: [
            champ('depotMinimum', depotMinimum, crypto.symbole),
            champ('confirmationsRequises', confirmationsRequises),
          ],
        };
      }),
  );

  return [
    {
      cle: 'achat',
      nom: t('operations.achat'),
      frais: texte('frais.achat.pourcentage'),
      limite: minimum(texte('limites.achat.minimum')),
      regle: t('regles.ajoutes'),
      reglages: reglages(['frais.achat.pourcentage', 'limites.achat.minimum']),
    },
    {
      cle: 'vente',
      nom: t('operations.vente'),
      frais: texte('frais.vente.pourcentage'),
      limite: minimum(texte('limites.vente.minimum')),
      regle: t('regles.deduits'),
      reglages: reglages(['frais.vente.pourcentage', 'limites.vente.minimum']),
    },
    ...depots,
    {
      cle: 'retrait',
      nom: t('operations.retrait'),
      frais: texte('frais.retrait.pourcentage'),
      limite: minimum(texte('frais.retrait.minimum')),
      regle: t('delai', { delai: texte('retraits.delaiAnnonce') }),
      reglages: reglages(['frais.retrait.pourcentage', 'frais.retrait.minimum']),
    },
    {
      cle: 'conversion',
      nom: t('operations.conversion'),
      frais: texte('frais.conversion.pourcentage'),
      limite: t('aucune'),
      regle: t('regles.deduitsConverti'),
      reglages: reglages(['frais.conversion.pourcentage']),
    },
    {
      cle: 'envoi',
      nom: t('operations.envoi'),
      frais: texte('frais.envoi.pourcentage'),
      limite: t('aucune'),
      regle: t('regles.ajoutesEnvoi'),
      reglages: reglages(['frais.envoi.pourcentage']),
    },
  ];
}

function Grille({ parametres, devises, cryptos }: Donnees) {
  const t = useTranslations('configuration.tauxFrais');
  const commun = useTranslations('configuration');
  const langue = useLocale();
  const { agir } = usePermissions();
  const { afficher } = useAfficherValeur();
  const lignes = useLignesFrais({ parametres, cryptos });
  const [choix, setChoix] = useState<{ cle: string; focus: boolean }>({ cle: 'achat', focus: false });
  const [annonce, setAnnonce] = useState<Annonce>();

  const autres = devises.filter(({ code, estActive }) => code !== 'USD' && estActive);
  const validite = parametres.find(({ cle }) => cle === 'cours.dureeValiditeMinutes');
  const nommerTaux = ({ nom }: DeviseGestion) => t('unUsd', { devise: nom.charAt(0).toLowerCase() + nom.slice(1) });
  const reglagesTaux = [
    ...autres.map((devise) =>
      reglageChamp('devises', devise.idDevise, 'unitesParUsd', nommerTaux(devise), devise.unitesParUsd, {
        unite: uniteTaux(devise),
      }),
    ),
    ...(validite ? [reglageParametre(validite)] : []),
  ];
  const modifiable = (ligne: LigneFrais) => ligne.reglages.some(({ permission }) => agir(permission));
  const peutChangerTaux = agir(permissionDe('devises'));
  const ligne = lignes.find(({ cle }) => cle === choix.cle);
  const formulaire =
    choix.cle === TAUX
      ? peutChangerTaux && { nom: t('taux'), reglages: reglagesTaux }
      : ligne && modifiable(ligne) && { nom: ligne.nom, reglages: ligne.reglages };
  const ouvrir = (cle: string) => {
    setAnnonce(undefined);
    setChoix({ cle, focus: true });
  };

  return (
    <>
      {annonce && <Bandeau ton={annonce.ton}>{annonce.texte}</Bandeau>}
      <div className="grid items-start gap-4 tablette:gap-5 bureau:grid-cols-[minmax(0,1fr)_23.75rem]">
        <div className="flex min-w-0 flex-col gap-4 tablette:gap-5">
          <Carte>
            <h2 className="mb-2 text-h3">{t('grille')}</h2>
            <ul className="tablette:hidden">
              {lignes.map((l) => (
                <li key={l.cle} className="border-b border-divider last:border-b-0">
                  <button
                    type="button"
                    disabled={!modifiable(l)}
                    onClick={() => ouvrir(l.cle)}
                    className="flex min-h-15 w-full items-center justify-between gap-4 py-2.5 text-left"
                  >
                    <span>
                      <span className="block text-body-small font-semibold">{l.nom}</span>
                      <span className="block text-caption font-medium text-text-2">{l.limite}</span>
                    </span>
                    <span className="shrink-0 text-body-small font-bold">{l.frais}</span>
                    <span className="sr-only">{modifiable(l) && commun('modifier')}</span>
                  </button>
                </li>
              ))}
            </ul>
            <table className="hidden w-full text-left text-body-small tablette:table">
              <thead>
                <tr className="border-b border-divider text-overline text-text-2 uppercase">
                  <th className="px-3 py-2.5">{t('colonnes.operation')}</th>
                  <th className="px-3 py-2.5 text-right">{t('colonnes.frais')}</th>
                  <th className="px-3 py-2.5">{t('colonnes.limite')}</th>
                  <th className="px-3 py-2.5">{t('colonnes.regle')}</th>
                  <th>
                    <span className="sr-only">{commun('actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.cle} className="border-b border-divider last:border-b-0">
                    <td className="px-3 py-2 font-bold">{l.nom}</td>
                    <td className="px-3 py-2 text-right font-bold whitespace-nowrap">{l.frais}</td>
                    <td className="px-3 py-2 text-text-2">{l.limite}</td>
                    <td className="px-3 py-2 text-text-2">{l.regle}</td>
                    <td className="py-0 text-right">
                      {modifiable(l) && (
                        <BoutonTexte
                          aria-label={commun('modifierElement', { nom: l.nom })}
                          onClick={() => ouvrir(l.cle)}
                        >
                          {commun('modifier')}
                        </BoutonTexte>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Carte>
          <Carte>
            <h2 className="mb-2 text-h3">{t('taux')}</h2>
            <dl className="text-body-small">
              {autres.map((devise) => (
                <LigneTaux key={devise.idDevise} nom={nommerTaux(devise)}>
                  {devise.unitesParUsd
                    ? `${formaterDecimal(devise.unitesParUsd, langue)}\u00a0${uniteTaux(devise).split(' /')[0]}`
                    : commun('vide')}
                </LigneTaux>
              ))}
              {validite && (
                <LigneTaux nom={validite.libelle}>{afficher(validite.valeur, formeParametre(validite))}</LigneTaux>
              )}
            </dl>
            {peutChangerTaux && (
              <Bouton variante="secondaire" taille="compact" className="mt-4 w-full" onClick={() => ouvrir(TAUX)}>
                <ArrowsClockwiseIcon className="size-4.5" weight="bold" aria-hidden />
                {t('mettreAJour')}
              </Bouton>
            )}
          </Carte>
        </div>
        {formulaire && (
          <Carte className="bureau:sticky bureau:top-7">
            <h2 className="mb-3 text-h3">{commun('modifierElement', { nom: formulaire.nom })}</h2>
            <FormulaireReglages
              key={`${choix.cle}-${choix.focus}`}
              reglages={formulaire.reglages}
              focus={choix.focus}
              action={commun('soumettre')}
              avertissement={choix.cle === TAUX ? t('avertissementTaux') : t('avertissement')}
              surAnnonce={setAnnonce}
            />
          </Carte>
        )}
      </div>
    </>
  );
}

function LigneTaux({ nom, children }: { nom: string; children: string }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 border-b border-divider py-2 last:border-b-0">
      <dt className="text-text-2">{nom}</dt>
      <dd className="text-right font-bold">{children}</dd>
    </div>
  );
}
