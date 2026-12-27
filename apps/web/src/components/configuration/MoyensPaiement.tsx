'use client';

import { BankIcon, CaretRightIcon, PlusIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, BoutonTexte } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { ChampSelection } from '@/components/ui/Champ';
import { EtatVide } from '@/components/ui/Etats';
import { Feuille } from '@/components/ui/Feuille';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { useCryptos, usePaysGestion } from '@/hooks/useConfiguration';
import { useNomPays, usePermissions } from '@/hooks/useDonnees';
import type { CryptoGestion, PaysGestion } from '@/lib/api/services';
import { abregerAdresse, formaterNumero } from '@/lib/format';
import { AdressesReserve, EtiquetteAdresse } from './AdressesReserve';
import type { Annonce } from './annonces';
import { ChampReglage, EtatReglage } from './ChampReglage';
import { AttenteDonnees, EcranReglages } from './EcranReglages';
import { FormulaireReglages } from './FormulaireReglages';
import { adresseCourante, permissionDe, reglageChamp, type OperateurPays, type ReseauCrypto } from './reglages';
import { useNommerChamp } from './textes';

type CompteMarchand = NonNullable<OperateurPays['comptesMarchands']>[number];
interface LigneCompte {
  pays: PaysGestion;
  operateur: OperateurPays;
  compte: CompteMarchand;
}

export function MoyensPaiement() {
  const pays = usePaysGestion();
  const cryptos = useCryptos();
  if (!pays.data || !cryptos.data) return <AttenteDonnees lectures={[pays, cryptos]} />;
  return (
    <EcranReglages>
      <Contenu pays={pays.data} cryptos={cryptos.data} />
    </EcranReglages>
  );
}

function Contenu({ pays, cryptos }: { pays: PaysGestion[]; cryptos: CryptoGestion[] }) {
  const t = useTranslations('configuration.moyensPaiement');
  const [annonce, setAnnonce] = useState<Annonce>();
  return (
    <>
      {annonce && <Bandeau ton={annonce.ton}>{annonce.texte}</Bandeau>}
      <div className="grid items-start gap-4 tablette:gap-5 bureau:grid-cols-[minmax(0,1fr)_26.25rem]">
        <NumerosMarchands pays={pays} surAnnonce={setAnnonce} />
        <AdressesDepot cryptos={cryptos} surAnnonce={setAnnonce} />
      </div>
      <Bandeau>{t('note')}</Bandeau>
    </>
  );
}

function NumerosMarchands({ pays, surAnnonce }: { pays: PaysGestion[]; surAnnonce: (annonce: Annonce) => void }) {
  const t = useTranslations('configuration.moyensPaiement');
  const commun = useTranslations('configuration');
  const nommer = useNommerChamp();
  const nommerPays = useNomPays();
  const { agir } = usePermissions();
  const [ajout, setAjout] = useState(false);
  const [modifiee, setModifiee] = useState<LigneCompte | null>(null);
  const peutAgir = agir(permissionDe('comptesMarchands'));
  const lignes = pays.flatMap((p) =>
    p.operateurs.flatMap((operateur) =>
      (operateur.comptesMarchands ?? []).map((compte): LigneCompte => ({ pays: p, operateur, compte })),
    ),
  );
  const nomComplet = ({ pays: p, operateur }: LigneCompte) => `${operateur.nom} · ${nommerPays(p)}`;
  const actif = (ligne: LigneCompte) =>
    reglageChamp(
      'comptesMarchands',
      ligne.compte.idCompteMarchand,
      'estActif',
      `${nomComplet(ligne)} · ${ligne.compte.numero}`,
      ligne.compte.estActif,
    );
  const numero = ({ pays: p, compte }: LigneCompte) => formaterNumero(compte.numero, p.indicatifTelephonique);
  const bouton = peutAgir && (
    <Bouton variante="secondaire" taille="compact" onClick={() => setAjout(true)}>
      <PlusIcon className="size-4.5" weight="bold" aria-hidden />
      {commun('ajouter')}
    </Bouton>
  );

  return (
    <Carte>
      <div className="mb-2 flex items-center justify-between gap-4">
        <h2 className="text-h3">{t('numeros')}</h2>
        {bouton}
      </div>
      {lignes.length === 0 ? (
        <EtatVide icone={BankIcon} titre={t('aucunNumero')} texte={t('aucunNumeroTexte')} />
      ) : (
        <>
          <ul className="tablette:hidden">
            {lignes.map((ligne) => (
              <li key={ligne.compte.idCompteMarchand} className="border-b border-divider last:border-b-0">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={!peutAgir}
                    onClick={() => setModifiee(ligne)}
                    className="flex min-h-15 min-w-0 flex-1 items-center gap-3 py-2.5 text-left"
                  >
                    <PastilleOperateur nom={ligne.operateur.nom} couleur={ligne.operateur.couleurMarque} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-body-small font-semibold">{ligne.operateur.nom}</span>
                      <span className="block text-caption font-medium text-text-2">
                        {nommerPays(ligne.pays)} · {numero(ligne)}
                      </span>
                    </span>
                    {peutAgir && <CaretRightIcon className="size-4 shrink-0 text-text-3" aria-hidden />}
                  </button>
                  <ChampReglage reglage={actif(ligne)} />
                </div>
                <EtatReglage reglage={actif(ligne)} />
              </li>
            ))}
          </ul>
          <table className="hidden w-full text-left text-body-small tablette:table">
            <thead>
              <tr className="border-b border-divider text-overline text-text-2 uppercase">
                <th className="px-3 py-2.5">{t('colonnes.operateur')}</th>
                <th className="px-3 py-2.5">{t('colonnes.numero')}</th>
                <th className="px-3 py-2.5">{nommer('nomTitulaire')}</th>
                <th className="px-3 py-2.5">{nommer('estActif')}</th>
                <th>
                  <span className="sr-only">{commun('actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((ligne) => (
                <tr key={ligne.compte.idCompteMarchand} className="border-b border-divider last:border-b-0">
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-3">
                      <PastilleOperateur nom={ligne.operateur.nom} couleur={ligne.operateur.couleurMarque} />
                      <span>
                        <span className="block font-semibold">{ligne.operateur.nom}</span>
                        <span className="block text-caption text-text-2">{nommerPays(ligne.pays)}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{numero(ligne)}</td>
                  <td className="px-3 py-2.5 text-text-2">{ligne.compte.nomTitulaire}</td>
                  <td className="px-3 py-2.5">
                    <ChampReglage reglage={actif(ligne)} />
                    <EtatReglage reglage={actif(ligne)} />
                  </td>
                  <td className="text-right">
                    {peutAgir && (
                      <BoutonTexte
                        aria-label={commun('modifierElement', { nom: nomComplet(ligne) })}
                        onClick={() => setModifiee(ligne)}
                      >
                        {commun('modifier')}
                      </BoutonTexte>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <Feuille ouverte={ajout} surFermeture={() => setAjout(false)} titre={t('ajoutNumero')} large>
        {ajout && <AjoutNumero pays={pays} surFermeture={() => setAjout(false)} surAnnonce={surAnnonce} />}
      </Feuille>
      <Feuille
        ouverte={modifiee !== null}
        surFermeture={() => setModifiee(null)}
        titre={modifiee ? nomComplet(modifiee) : t('numeros')}
        large
      >
        {modifiee && (
          <FormulaireReglages
            reglages={(['nomTitulaire', 'seuilAlerte'] as const).map((champ) =>
              reglageChamp(
                'comptesMarchands',
                modifiee.compte.idCompteMarchand,
                champ,
                nommer(champ),
                modifiee.compte[champ],
                { description: champ === 'seuilAlerte' ? t('seuilTexte') : undefined },
              ),
            )}
            action={commun('soumettre')}
            surFermeture={() => setModifiee(null)}
            surAnnonce={surAnnonce}
          >
            <p className="text-body-small text-text-2">{t('remplacement', { numero: numero(modifiee) })}</p>
          </FormulaireReglages>
        )}
      </Feuille>
    </Carte>
  );
}

interface PropsAjout {
  pays: PaysGestion[];
  surFermeture: () => void;
  surAnnonce: (annonce: Annonce) => void;
}

function AjoutNumero({ pays, ...actions }: PropsAjout) {
  const t = useTranslations('configuration.moyensPaiement');
  const commun = useTranslations('configuration');
  const nommer = useNommerChamp();
  const nommerPays = useNomPays();
  const operateurs = pays.flatMap((p) =>
    p.operateurs.map(({ idOperateurPays, nom }) => ({ idOperateurPays, nom: `${nom} · ${nommerPays(p)}` })),
  );
  const [idOperateurPays, setId] = useState(operateurs[0]?.idOperateurPays);
  if (!idOperateurPays) return <p className="text-body-small text-text-2">{t('aucunOperateur')}</p>;
  return (
    <FormulaireReglages
      reglages={[
        reglageChamp('comptesMarchands', '', 'numero', nommer('numero'), '', { description: t('numeroTexte') }),
        reglageChamp('comptesMarchands', '', 'nomTitulaire', nommer('nomTitulaire'), ''),
        reglageChamp('comptesMarchands', '', 'seuilAlerte', nommer('seuilAlerte'), null, {
          description: t('seuilTexte'),
        }),
      ]}
      creation={{ entite: 'comptesMarchands', valeurs: { idOperateurPays, estActif: true } }}
      action={commun('soumettre')}
      avertissement={t('ajoutTexte')}
      {...actions}
    >
      <ChampSelection
        libelle={t('colonnes.operateur')}
        value={idOperateurPays}
        onChange={({ target }) => setId(target.value)}
      >
        {operateurs.map((operateur) => (
          <option key={operateur.idOperateurPays} value={operateur.idOperateurPays}>
            {operateur.nom}
          </option>
        ))}
      </ChampSelection>
    </FormulaireReglages>
  );
}

function AdressesDepot({ cryptos, surAnnonce }: { cryptos: CryptoGestion[]; surAnnonce: (annonce: Annonce) => void }) {
  const t = useTranslations('configuration.moyensPaiement');
  const commun = useTranslations('configuration');
  const [ouvert, setOuvert] = useState<{ symbole: string; idCryptoReseau: string } | null>(null);
  const lignes = cryptos.flatMap(({ symbole, reseaux }) => reseaux.map((reseau) => ({ symbole, reseau })));
  const choisi: ReseauCrypto | undefined = lignes.find(
    ({ reseau }) => reseau.idCryptoReseau === ouvert?.idCryptoReseau,
  )?.reseau;
  return (
    <Carte>
      <h2 className="mb-1 text-h3">{t('adresses')}</h2>
      <ul>
        {lignes.map(({ symbole, reseau }) => {
          const adresse = adresseCourante(reseau);
          return (
            <li key={reseau.idCryptoReseau} className="border-b border-divider last:border-b-0">
              <button
                type="button"
                onClick={() => setOuvert({ symbole, idCryptoReseau: reseau.idCryptoReseau })}
                className="flex min-h-16 w-full items-center gap-3 py-2.5 text-left"
              >
                <LogoCrypto symbole={symbole} reseau={reseau.code} />
                <span className="min-w-0 flex-1">
                  <span className="block text-body-small font-semibold">
                    {symbole} · {reseau.code}
                  </span>
                  <span className="block text-caption font-medium text-text-2">
                    {adresse ? abregerAdresse(adresse.adresse) : commun('nonConfiguree')}
                  </span>
                </span>
                <EtiquetteAdresse adresse={adresse} />
              </button>
            </li>
          );
        })}
      </ul>
      <Feuille
        ouverte={choisi !== undefined}
        surFermeture={() => setOuvert(null)}
        titre={choisi ? `${ouvert?.symbole ?? ''} · ${choisi.code}` : t('adresses')}
        large
      >
        {choisi && <AdressesReserve reseau={choisi} surFermeture={() => setOuvert(null)} surAnnonce={surAnnonce} />}
      </Feuille>
    </Carte>
  );
}
