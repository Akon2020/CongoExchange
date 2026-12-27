'use client';

import {
  CaretRightIcon,
  LinkSimpleIcon,
  ListNumbersIcon,
  PlusIcon,
  TextBIcon,
  TextItalicIcon,
} from '@phosphor-icons/react/ssr';
import type { Icon } from '@phosphor-icons/react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { TexteMisEnForme } from '@/components/commun/TexteMisEnForme';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, BoutonTexte } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { ChampSelection } from '@/components/ui/Champ';
import { Feuille } from '@/components/ui/Feuille';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { useOperateurs } from '@/hooks/useConfiguration';
import { usePermissions } from '@/hooks/useDonnees';
import { useInsertion } from '@/hooks/useInsertion';
import type { PaysGestion } from '@/lib/api/services';
import { formaterNumero } from '@/lib/format';
import type { Annonce } from './annonces';
import { ChampReglage, EtatReglage } from './ChampReglage';
import { AttenteDonnees, FeuilleReglages } from './EcranReglages';
import { FormulaireReglages } from './FormulaireReglages';
import { permissionDe, reglageChamp, type OperateurPays, type Reglage } from './reglages';
import { useNommerChamp } from './textes';
import { useBrouillonPartage } from './useBrouillon';

export function OperateursPays({ pays }: { pays: PaysGestion }) {
  const t = useTranslations('configuration.paysOperateurs');
  const commun = useTranslations('configuration');
  const nommer = useNommerChamp();
  const { agir } = usePermissions();
  const { modifie } = useBrouillonPartage();
  const { operateurs, indicatifTelephonique } = pays;
  const [choisi, setChoisi] = useState(operateurs[0]?.idOperateurPays);
  const [feuille, setFeuille] = useState<string | null>(null);
  const [ajout, setAjout] = useState(false);
  const [annonce, setAnnonce] = useState<Annonce>();

  const numero = ({ comptesMarchands }: OperateurPays) => {
    if (comptesMarchands === null) return commun('masque');
    const actif = comptesMarchands.find(({ estActif }) => estActif);
    return actif ? formaterNumero(actif.numero, indicatifTelephonique) : commun('nonConfigure');
  };
  const lignes = operateurs.map((operateur) => {
    const { idOperateurPays, nom } = operateur;
    const champ = (cle: 'montantMinimum' | 'montantMaximum' | 'estActif') =>
      reglageChamp('operateursPays', idOperateurPays, cle, `${nom} · ${nommer(cle)}`, operateur[cle]);
    return {
      operateur,
      minimum: champ('montantMinimum'),
      maximum: champ('montantMaximum'),
      actif: champ('estActif'),
    };
  });
  const operateurChoisi = operateurs.find(({ idOperateurPays }) => idOperateurPays === choisi);

  return (
    <>
      <Carte>
        <div className="mb-2 flex items-center justify-between gap-4">
          <h2 className="text-h3">{t('operateurs')}</h2>
          {agir(permissionDe('operateursPays')) && (
            <Bouton variante="secondaire" taille="compact" onClick={() => setAjout(true)}>
              <PlusIcon className="size-4.5" weight="bold" aria-hidden />
              {commun('ajouter')}
            </Bouton>
          )}
        </div>
        {annonce && <Bandeau ton={annonce.ton}>{annonce.texte}</Bandeau>}
        {operateurs.length === 0 && <p className="py-4 text-body-small text-text-2">{t('aucunOperateur')}</p>}
        <ul className="tablette:hidden">
          {lignes.map(({ operateur, minimum, maximum, actif }) => (
            <li key={operateur.idOperateurPays} className="border-b border-divider last:border-b-0">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setChoisi(operateur.idOperateurPays);
                    setFeuille(operateur.idOperateurPays);
                  }}
                  className="flex min-h-15 min-w-0 flex-1 items-center gap-3 py-2.5 text-left"
                >
                  <PastilleOperateur nom={operateur.nom} couleur={operateur.couleurMarque} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-body-small font-semibold">
                      {operateur.nom}
                      {(modifie(minimum) || modifie(maximum)) && (
                        <span aria-hidden className="size-2 shrink-0 rounded-full bg-primary" />
                      )}
                    </span>
                    <span className="block text-caption font-medium text-text-2">{numero(operateur)}</span>
                  </span>
                  <span className="sr-only">{commun('modifier')}</span>
                  <CaretRightIcon className="size-4 shrink-0 text-text-3" aria-hidden />
                </button>
                <ChampReglage reglage={actif} />
              </div>
              <EtatReglage reglage={actif} />
              <FeuilleReglages
                titre={operateur.nom}
                ouverte={feuille === operateur.idOperateurPays}
                surFermeture={() => setFeuille(null)}
                reglages={[minimum, maximum]}
              />
            </li>
          ))}
        </ul>
        {operateurs.length > 0 && (
          <table className="hidden w-full text-left text-body-small tablette:table">
            <thead>
              <tr className="border-b border-divider text-overline text-text-2 uppercase">
                <th className="px-2 py-2.5 bureau:px-3">{t('colonnes.operateur')}</th>
                <th className="hidden px-3 py-2.5 bureau:table-cell">{t('colonnes.numero')}</th>
                <th className="px-2 py-2.5">{nommer('montantMinimum')}</th>
                <th className="px-2 py-2.5">{nommer('montantMaximum')}</th>
                <th className="px-2 py-2.5">{nommer('estActif')}</th>
                <th>
                  <span className="sr-only">{commun('actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {lignes.map(({ operateur, minimum, maximum, actif }) => (
                <tr key={operateur.idOperateurPays} className="border-b border-divider align-top last:border-b-0">
                  <td className="px-2 py-3 bureau:px-3">
                    <span className="flex min-h-10 items-center gap-3">
                      <PastilleOperateur nom={operateur.nom} couleur={operateur.couleurMarque} />
                      <span>
                        <span className="block font-semibold">{operateur.nom}</span>
                        <span className="block text-caption text-text-2 bureau:hidden">{numero(operateur)}</span>
                      </span>
                    </span>
                  </td>
                  <td className="hidden px-3 py-3 whitespace-nowrap text-text-2 bureau:table-cell">
                    <span className="flex min-h-10 items-center">{numero(operateur)}</span>
                  </td>
                  {[minimum, maximum].map((reglage) => (
                    <td key={reglage.id} className="w-36 px-2 py-3">
                      <ChampReglage reglage={reglage} className="w-full" />
                      <EtatReglage reglage={reglage} />
                    </td>
                  ))}
                  <td className="px-2 py-3">
                    <span className="flex min-h-10 items-center">
                      <ChampReglage reglage={actif} />
                    </span>
                    <EtatReglage reglage={actif} />
                  </td>
                  <td className="py-3 text-right">
                    <BoutonTexte
                      aria-pressed={operateur.idOperateurPays === choisi}
                      aria-label={t('instructionsDe', { operateur: operateur.nom })}
                      onClick={() => setChoisi(operateur.idOperateurPays)}
                    >
                      {t('instructions')}
                    </BoutonTexte>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Carte>
      {operateurChoisi && <EditeurInstructions key={choisi} operateur={operateurChoisi} />}
      <Feuille ouverte={ajout} surFermeture={() => setAjout(false)} titre={t('ajoutOperateur')} large>
        {ajout && <AjoutOperateur pays={pays} surFermeture={() => setAjout(false)} surAnnonce={setAnnonce} />}
      </Feuille>
    </>
  );
}

function EditeurInstructions({ operateur }: { operateur: OperateurPays }) {
  const t = useTranslations('configuration.paysOperateurs');
  const id = useId();
  const brouillon = useBrouillonPartage();
  const titre = t('instructionsDe', { operateur: operateur.nom });
  const reglage: Reglage = reglageChamp(
    'operateursPays',
    operateur.idOperateurPays,
    'instructionsPaiement',
    titre,
    operateur.instructionsPaiement,
  );
  const saisie = brouillon.lire(reglage);
  const texte = typeof saisie === 'string' ? saisie : '';
  const { zone, transformer } = useInsertion((nouveau) => brouillon.changer(reglage, nouveau));
  const verrouille = brouillon.verrouille(reglage);
  const entourer = (marque: string) => () =>
    transformer((selection) => ({
      texte: `${marque}${selection}${marque}`,
      curseur: selection ? undefined : marque.length,
    }));
  const outils: [Icon, string, () => void][] = [
    [TextBIcon, t('outils.gras'), entourer('**')],
    [TextItalicIcon, t('outils.italique'), entourer('_')],
    [
      ListNumbersIcon,
      t('outils.liste'),
      () =>
        transformer((selection) => ({
          texte: selection
            .split('\n')
            .map((ligne, rang) => `${rang + 1}. ${ligne}`)
            .join('\n'),
        })),
    ],
    [
      LinkSimpleIcon,
      t('outils.lien'),
      () => transformer((selection) => ({ texte: `[${selection || t('outils.texteLien')}](https://)` })),
    ],
  ];

  return (
    <Carte>
      <h3 className="mb-2.5 flex items-center gap-2 text-body-small font-semibold">
        <PastilleOperateur petite nom={operateur.nom} couleur={operateur.couleurMarque} />
        <span id={`${id}-titre`}>{titre}</span>
      </h3>
      <div className="rounded-sm border border-transparent bg-surface-2 focus-within:border-primary">
        <div className="flex flex-wrap items-center gap-1 border-b border-divider px-2">
          {outils.map(([Icone, libelle, action]) => (
            <button
              key={libelle}
              type="button"
              aria-label={libelle}
              title={libelle}
              disabled={verrouille}
              onClick={action}
              className="grid size-12 place-items-center rounded-sm hover:bg-surface-3 disabled:text-text-3 bureau:size-9"
            >
              <Icone className="size-4.5" weight="bold" aria-hidden />
            </button>
          ))}
          <span className="flex flex-wrap tablette:ml-auto">
            {['{{montant}}', '{{numero_marchand}}'].map((variable) => (
              <button
                key={variable}
                type="button"
                disabled={verrouille}
                aria-label={t('outils.variable', { variable })}
                onClick={() => transformer(() => ({ texte: variable }))}
                className="min-h-12 rounded-sm px-3 text-label text-text-2 hover:bg-surface-3 bureau:min-h-11"
              >
                {variable}
              </button>
            ))}
          </span>
        </div>
        <textarea
          ref={zone}
          rows={6}
          value={texte}
          maxLength={4000}
          disabled={verrouille}
          aria-labelledby={`${id}-titre`}
          aria-describedby={`${id}-aide`}
          onChange={({ target }) => brouillon.changer(reglage, target.value)}
          className="block w-full resize-y bg-transparent px-4 py-3.5 text-body-small outline-none"
        />
      </div>
      <p id={`${id}-aide`} className="mt-2 text-caption text-text-2">
        {t('instructionsTexte')}
      </p>
      <EtatInstructions reglage={reglage} />
      {texte.trim() && (
        <div className="mt-4">
          <p className="mb-1.5 text-label text-text-2">{t('apercu')}</p>
          <div className="rounded-sm border px-4 py-3 text-body-small">
            <TexteMisEnForme texte={texte} />
          </div>
        </div>
      )}
    </Carte>
  );
}

/** Le texte d'avant est trop long pour être répété : seules l'erreur et l'attente sont dites. */
function EtatInstructions({ reglage }: { reglage: Reglage }) {
  const t = useTranslations('configuration');
  const validation = useTranslations('validation');
  const brouillon = useBrouillonPartage();
  const erreur = brouillon.erreur(reglage);
  const attente = brouillon.attente(reglage);
  if (erreur) return <p className="mt-1 text-caption text-danger">{validation(erreur)}</p>;
  return attente ? <p className="mt-1 text-caption text-warning">{t('ligneEnAttente')}</p> : null;
}

const NOUVEAU = 'nouveau';

/** Code stable tiré du nom : « Orange Money » devient `orangeMoney`. */
const composerCode = (nom: string) =>
  nom
    .normalize('NFD')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .split(/\s+/)
    .map((mot, rang) => (rang === 0 ? mot.toLowerCase() : mot.charAt(0).toUpperCase() + mot.slice(1).toLowerCase()))
    .join('')
    .slice(0, 30);

interface PropsAjout {
  pays: PaysGestion;
  surFermeture: () => void;
  surAnnonce: (annonce: Annonce) => void;
}

/** Ouvre un opérateur dans le pays. Un opérateur inconnu est d'abord créé, avec sa propre approbation. */
function AjoutOperateur({ pays, ...actions }: PropsAjout) {
  const t = useTranslations('configuration.paysOperateurs');
  const commun = useTranslations('configuration');
  const nommer = useNommerChamp();
  const operateurs = useOperateurs();
  const [choix, setChoix] = useState('');
  if (!operateurs.data) return <AttenteDonnees lectures={[operateurs]} />;

  const dejaOuverts = pays.operateurs.map((operateur) => operateur.idOperateur);
  const libres = operateurs.data.filter((operateur) => !dejaOuverts.includes(operateur.idOperateur));
  const idOperateur = choix || (libres[0]?.idOperateur ?? NOUVEAU);
  const estNouveau = idOperateur === NOUVEAU;
  const reglages = estNouveau
    ? [
        reglageChamp('operateursMobileMoney', '', 'nom', nommer('nom'), ''),
        reglageChamp('operateursMobileMoney', '', 'couleurMarque', nommer('couleurMarque'), '#0E1B3D'),
      ]
    : (['montantMinimum', 'montantMaximum'] as const).map((champ) =>
        reglageChamp('operateursPays', '', champ, nommer(champ), null, { description: commun('facultatif') }),
      );

  return (
    <FormulaireReglages
      key={estNouveau ? NOUVEAU : 'existant'}
      reglages={reglages}
      creation={
        estNouveau
          ? { entite: 'operateursMobileMoney', valeurs: {} }
          : { entite: 'operateursPays', valeurs: { idPays: pays.idPays, idOperateur, estActif: false } }
      }
      completer={estNouveau ? ({ nom }) => ({ code: composerCode(String(nom)) }) : undefined}
      action={commun('soumettre')}
      {...actions}
    >
      <ChampSelection
        libelle={t('colonnes.operateur')}
        value={idOperateur}
        onChange={({ target }) => setChoix(target.value)}
        aide={estNouveau ? t('nouveauTexte') : t('ajoutTexte')}
      >
        {libres.map((operateur) => (
          <option key={operateur.idOperateur} value={operateur.idOperateur}>
            {operateur.nom}
          </option>
        ))}
        <option value={NOUVEAU}>{t('nouvelOperateur')}</option>
      </ChampSelection>
    </FormulaireReglages>
  );
}
