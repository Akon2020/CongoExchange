'use client';

import { CaretRightIcon, PlusIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, BoutonTexte } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Feuille } from '@/components/ui/Feuille';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { useCryptos } from '@/hooks/useConfiguration';
import { usePermissions } from '@/hooks/useDonnees';
import type { CryptoGestion } from '@/lib/api/services';
import type { Annonce } from './annonces';
import { ChampReglage, EtatReglage } from './ChampReglage';
import { AttenteDonnees, EcranReglages, FeuilleReglages } from './EcranReglages';
import { FormulaireReglages } from './FormulaireReglages';
import { permissionDe, reglageChamp } from './reglages';
import { ReseauxDeCrypto } from './ReseauxCrypto';
import { useNommerChamp } from './textes';
import { useBrouillonPartage } from './useBrouillon';

const SERVICES = ['achatActif', 'venteActive', 'depotActif', 'retraitActif'] as const;

export function CryptosReseaux() {
  const cryptos = useCryptos();
  if (!cryptos.data) return <AttenteDonnees lectures={[cryptos]} />;
  return (
    <EcranReglages>
      <Contenu cryptos={cryptos.data} />
    </EcranReglages>
  );
}

function Contenu({ cryptos }: { cryptos: CryptoGestion[] }) {
  const t = useTranslations('configuration.cryptosReseaux');
  const [idCrypto, setIdCrypto] = useState(cryptos[0]?.idCrypto);
  const [annonce, setAnnonce] = useState<Annonce>();
  const choisie = cryptos.find((crypto) => crypto.idCrypto === idCrypto);
  return (
    <>
      {annonce && <Bandeau ton={annonce.ton}>{annonce.texte}</Bandeau>}
      <ListeCryptos cryptos={cryptos} idCrypto={idCrypto} surChoix={setIdCrypto} surAnnonce={setAnnonce} />
      {choisie && <ReseauxDeCrypto key={choisie.idCrypto} crypto={choisie} surAnnonce={setAnnonce} />}
      <Bandeau ton="attention">{t('avertissement')}</Bandeau>
    </>
  );
}

interface PropsListe {
  cryptos: CryptoGestion[];
  idCrypto: string | undefined;
  surChoix: (idCrypto: string) => void;
  surAnnonce: (annonce: Annonce) => void;
}

function ListeCryptos({ cryptos, idCrypto, surChoix, surAnnonce }: PropsListe) {
  const t = useTranslations('configuration.cryptosReseaux');
  const commun = useTranslations('configuration');
  const nommer = useNommerChamp();
  const { agir } = usePermissions();
  const { modifie } = useBrouillonPartage();
  const [feuille, setFeuille] = useState<string | null>(null);
  const [ajout, setAjout] = useState(false);
  const lignes = cryptos.map((crypto) => ({
    crypto,
    services: SERVICES.map((service) =>
      reglageChamp('cryptomonnaies', crypto.idCrypto, service, `${crypto.nom} · ${nommer(service)}`, crypto[service]),
    ),
  }));

  return (
    <Carte>
      <div className="mb-2 flex items-center justify-between gap-4">
        <h2 className="text-h3">{t('proposees')}</h2>
        {agir(permissionDe('cryptomonnaies')) && (
          <Bouton variante="secondaire" taille="compact" onClick={() => setAjout(true)}>
            <PlusIcon className="size-4.5" weight="bold" aria-hidden />
            {t('ajouter')}
          </Bouton>
        )}
      </div>
      <ul className="tablette:hidden">
        {lignes.map(({ crypto, services }) => (
          <li key={crypto.idCrypto} className="border-b border-divider last:border-b-0">
            <button
              type="button"
              onClick={() => {
                surChoix(crypto.idCrypto);
                setFeuille(crypto.idCrypto);
              }}
              className="flex min-h-15 w-full items-center gap-3 py-2.5 text-left"
            >
              <LogoCrypto symbole={crypto.symbole} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-body-small font-semibold">
                  {crypto.nom}
                  {services.some(modifie) && <span aria-hidden className="size-2 shrink-0 rounded-full bg-primary" />}
                </span>
                <span className="block text-caption font-medium text-text-2">
                  {SERVICES.filter((service) => crypto[service]).map(nommer).join(' · ') || t('aucunService')}
                </span>
              </span>
              <CaretRightIcon className="size-4 shrink-0 text-text-3" aria-hidden />
              <span className="sr-only">{commun('modifier')}</span>
            </button>
            <FeuilleReglages
              titre={`${crypto.nom} (${crypto.symbole})`}
              ouverte={feuille === crypto.idCrypto}
              surFermeture={() => setFeuille(null)}
              reglages={services}
            />
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left text-body-small tablette:table">
        <thead>
          <tr className="border-b border-divider text-overline text-text-2 uppercase">
            <th className="px-3 py-2.5">{t('colonnes.crypto')}</th>
            {SERVICES.map((service) => (
              <th key={service} className="px-3 py-2.5">
                {nommer(service)}
              </th>
            ))}
            <th>
              <span className="sr-only">{commun('actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lignes.map(({ crypto, services }) => (
            <tr key={crypto.idCrypto} className="border-b border-divider last:border-b-0">
              <td className="px-3 py-2.5">
                <span className="flex items-center gap-3">
                  <LogoCrypto symbole={crypto.symbole} />
                  <span>
                    <span className="block font-semibold">{crypto.nom}</span>
                    <span className="block text-caption text-text-2">{crypto.symbole}</span>
                  </span>
                </span>
              </td>
              {services.map((reglage) => (
                <td key={reglage.id} className="px-3 py-2.5">
                  <ChampReglage reglage={reglage} />
                  <EtatReglage reglage={reglage} />
                </td>
              ))}
              <td className="text-right">
                <BoutonTexte
                  aria-pressed={crypto.idCrypto === idCrypto}
                  aria-label={t('reseauxDe', { nom: crypto.nom, symbole: crypto.symbole })}
                  onClick={() => surChoix(crypto.idCrypto)}
                >
                  {t('reseaux')}
                </BoutonTexte>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Feuille ouverte={ajout} surFermeture={() => setAjout(false)} titre={t('ajouter')} large>
        {ajout && (
          <FormulaireReglages
            reglages={[
              ...(['symbole', 'nom', 'decimales'] as const).map((champ) =>
                reglageChamp('cryptomonnaies', '', champ, nommer(champ), ''),
              ),
              reglageChamp('cryptomonnaies', '', 'identifiantCours', nommer('identifiantCours'), null, {
                description: t('identifiantCoursTexte'),
              }),
            ]}
            creation={{ entite: 'cryptomonnaies', valeurs: {} }}
            action={commun('soumettre')}
            surFermeture={() => setAjout(false)}
            surAnnonce={surAnnonce}
          >
            <p className="text-body-small text-text-2">{t('ajoutTexte')}</p>
          </FormulaireReglages>
        )}
      </Feuille>
    </Carte>
  );
}
