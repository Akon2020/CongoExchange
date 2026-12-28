'use client';

import { PlusIcon, TreeStructureIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { ChampSelection } from '@/components/ui/Champ';
import { EtatVide } from '@/components/ui/Etats';
import { Feuille } from '@/components/ui/Feuille';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { useReseaux } from '@/hooks/useConfiguration';
import { usePermissions } from '@/hooks/useDonnees';
import type { CryptoGestion } from '@/lib/api/services';
import { abregerAdresse } from '@/lib/format';
import { AdressesReserve } from './AdressesReserve';
import type { Annonce } from './annonces';
import { ChampReglage, EtatReglage, LigneFixe, LigneReglage } from './ChampReglage';
import { AttenteDonnees } from './EcranReglages';
import { FormulaireReglages } from './FormulaireReglages';
import { adresseCourante, permissionDe, reglageChamp, type Champ, type ReseauCrypto } from './reglages';
import { useNommerChamp } from './textes';

interface Props {
  crypto: CryptoGestion;
  surAnnonce: (annonce: Annonce) => void;
}

export function ReseauxDeCrypto({ crypto, surAnnonce }: Props) {
  const t = useTranslations('configuration.cryptosReseaux');
  const { agir } = usePermissions();
  const [ajout, setAjout] = useState(false);
  const nommer = useNommerChamp();
  const { idCrypto, nom, symbole, reseaux } = crypto;
  const bouton = agir(permissionDe('cryptoReseaux')) && (
    <Bouton variante="secondaire" taille="compact" onClick={() => setAjout(true)}>
      <PlusIcon className="size-4.5" weight="bold" aria-hidden />
      {t('ajouterReseau')}
    </Bouton>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-h3">{t('reseauxDe', { nom, symbole })}</h2>
        {reseaux.length > 0 && bouton}
      </div>
      <Carte>
        <LigneReglage
          reglage={reglageChamp('cryptomonnaies', idCrypto, 'identifiantCours', nommer('identifiantCours'), crypto.identifiantCours, {
            description: t('identifiantCoursTexte'),
          })}
        />
      </Carte>
      {reseaux.length === 0 ? (
        <Carte>
          <EtatVide icone={TreeStructureIcon} titre={t('aucunReseau')} texte={t('aucunReseauTexte')} action={bouton} />
        </Carte>
      ) : (
        <div className="grid items-start gap-4 tablette:gap-5 bureau:grid-cols-2">
          {reseaux.map((reseau) => (
            <CarteReseau key={reseau.idCryptoReseau} {...{ crypto, reseau, surAnnonce }} />
          ))}
        </div>
      )}
      <Feuille ouverte={ajout} surFermeture={() => setAjout(false)} titre={t('ajouterReseau')} large>
        {ajout && <AjoutReseau crypto={crypto} surFermeture={() => setAjout(false)} surAnnonce={surAnnonce} />}
      </Feuille>
    </>
  );
}

function CarteReseau({ crypto, reseau, surAnnonce }: Props & { reseau: ReseauCrypto }) {
  const t = useTranslations('configuration.cryptosReseaux');
  const commun = useTranslations('configuration');
  const nommer = useNommerChamp();
  const { agir } = usePermissions();
  const [adresses, setAdresses] = useState(false);
  const { symbole } = crypto;
  const { idCryptoReseau, estActif } = reseau;
  const champ = (nom: 'confirmationsRequises' | 'depotMinimum' | 'fraisRetraitReseau', unite?: string) =>
    reglageChamp('cryptoReseaux', idCryptoReseau, nom, nommer(nom), reseau[nom], { unite });
  const nomInterrupteur = t('reseauActif', { reseau: reseau.nom });
  const actif = reglageChamp('cryptoReseaux', idCryptoReseau, 'estActif', nomInterrupteur, estActif);
  const adresse = adresseCourante(reseau);
  const action = agir(permissionDe('adressesReserve')) ? t('changer') : t('voir');

  return (
    <Carte>
      <div className="flex items-center gap-3">
        <LogoCrypto symbole={symbole} reseau={reseau.code} />
        <div className="min-w-0 flex-1">
          <h3 className="text-subtitle">{reseau.nom}</h3>
          <p className="text-caption text-text-2">{symbole}</p>
        </div>
        <ChampReglage reglage={actif} />
      </div>
      <EtatReglage reglage={actif} />
      <div className="mt-1">
        <LigneReglage reglage={champ('confirmationsRequises')} />
        <LigneReglage reglage={champ('depotMinimum', symbole)} />
        <LigneReglage reglage={champ('fraisRetraitReseau', symbole)} />
        <LigneFixe
          libelle={t('adresse')}
          description={
            reseau.adressesReserve === null
              ? commun('masque')
              : adresse
                ? abregerAdresse(adresse.adresse)
                : commun('nonConfiguree')
          }
        >
          {reseau.adressesReserve !== null && (
            <Bouton
              variante="contour"
              taille="compact"
              onClick={() => setAdresses(true)}
              aria-label={t('gererAdresse', { action, reseau: reseau.nom })}
            >
              {action}
            </Bouton>
          )}
        </LigneFixe>
      </div>
      <Feuille ouverte={adresses} surFermeture={() => setAdresses(false)} titre={`${symbole} · ${reseau.code}`} large>
        {adresses && (
          <AdressesReserve reseau={reseau} surFermeture={() => setAdresses(false)} surAnnonce={surAnnonce} />
        )}
      </Feuille>
    </Carte>
  );
}

const NOUVEAU = 'nouveau';

/** Rattache un réseau à la crypto. Un réseau inconnu est d'abord créé, avec sa propre approbation. */
function AjoutReseau({ crypto, ...actions }: Props & { surFermeture: () => void }) {
  const t = useTranslations('configuration.cryptosReseaux');
  const commun = useTranslations('configuration');
  const nommer = useNommerChamp();
  const reseaux = useReseaux();
  const [choix, setChoix] = useState('');
  if (!reseaux.data) return <AttenteDonnees lectures={[reseaux]} />;

  const libres = reseaux.data.filter(({ idReseau }) => !crypto.reseaux.some((r) => r.idReseau === idReseau));
  const idReseau = choix || (libres[0]?.idReseau ?? NOUVEAU);
  const estNouveau = idReseau === NOUVEAU;
  const champ = (nom: Champ, valeur: '' | null, complement?: { unite?: string; description?: string }) =>
    reglageChamp(estNouveau ? 'reseaux' : 'cryptoReseaux', '', nom, nommer(nom), valeur, complement);
  const unite = crypto.symbole;
  const reglages = estNouveau
    ? [
        { ...champ('code', ''), libelle: t('codeReseau'), type: 'codeReseau' as const },
        champ('nom', ''),
        champ('urlExplorateur', null, { description: t('explorateurTexte') }),
      ]
    : [
        champ('confirmationsRequises', ''),
        champ('depotMinimum', '', { unite }),
        champ('fraisRetraitReseau', '', { unite }),
        champ('adresseContrat', null, { description: commun('facultatif') }),
      ];

  return (
    <FormulaireReglages
      key={estNouveau ? NOUVEAU : 'existant'}
      reglages={reglages}
      creation={
        estNouveau
          ? { entite: 'reseaux', valeurs: {} }
          : { entite: 'cryptoReseaux', valeurs: { idCrypto: crypto.idCrypto, idReseau } }
      }
      action={commun('soumettre')}
      {...actions}
    >
      <ChampSelection
        libelle={t('reseau')}
        value={idReseau}
        onChange={({ target }) => setChoix(target.value)}
        aide={estNouveau ? t('nouveauReseauTexte') : t('ajoutReseauTexte')}
      >
        {libres.map((reseau) => (
          <option key={reseau.idReseau} value={reseau.idReseau}>
            {reseau.nom}
          </option>
        ))}
        <option value={NOUVEAU}>{t('nouveauReseau')}</option>
      </ChampSelection>
    </FormulaireReglages>
  );
}
