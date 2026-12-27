'use client';

import { PlusIcon } from '@phosphor-icons/react/ssr';
import { useMutation } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Etiquette } from '@/components/ui/Etiquette';
import { useActualiserReglages, useDemande } from '@/hooks/useConfiguration';
import { useModificationsEnAttente, usePermissions } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { api, lire } from '@/lib/api/navigateur';
import { useAnnonceDemande, type Annonce } from './annonces';
import { FormulaireMotif } from './EcranReglages';
import { FormulaireReglages } from './FormulaireReglages';
import { permissionDe, reglageChamp, type ReseauCrypto } from './reglages';
import { useNommerChamp } from './textes';

type Adresse = NonNullable<ReseauCrypto['adressesReserve']>[number];

interface Props {
  reseau: ReseauCrypto;
  surFermeture: () => void;
  surAnnonce: (annonce: Annonce) => void;
}

/**
 * Une adresse ne se modifie jamais : on en ajoute une autre, on la teste avec un petit envoi, puis on la
 * met en service à la place de l'ancienne.
 */
export function AdressesReserve({ reseau, surFermeture, surAnnonce }: Props) {
  const t = useTranslations('configuration.adresses');
  const commun = useTranslations('configuration');
  const nommer = useNommerChamp();
  const messageErreur = useMessageErreur();
  const { agir } = usePermissions();
  const { data: enAttente } = useModificationsEnAttente();
  const actualiser = useActualiserReglages();
  const annoncer = useAnnonceDemande();
  const demande = useDemande();
  const [vue, setVue] = useState<'liste' | 'ajout' | Adresse>('liste');
  const test = useMutation({
    mutationFn: (idAdresseReserve: string) =>
      lire(
        api.equipe.POST('/v1/configuration/adresses-reserve/{idAdresseReserve}/verification', {
          params: { path: { idAdresseReserve } },
        }),
      ),
    onSettled: () => actualiser(),
  });
  const adresses = reseau.adressesReserve ?? [];
  const peutAgir = agir(permissionDe('adressesReserve'));

  if (vue === 'ajout') {
    return (
      <FormulaireReglages
        reglages={[
          reglageChamp('adressesReserve', '', 'adresse', nommer('adresse'), ''),
          reglageChamp('adressesReserve', '', 'libelle', nommer('libelle'), '', { description: t('libelleTexte') }),
        ]}
        creation={{ entite: 'adressesReserve', valeurs: { idCryptoReseau: reseau.idCryptoReseau } }}
        action={commun('soumettre')}
        surFermeture={surFermeture}
        surAnnonce={surAnnonce}
      >
        <Bandeau ton="attention">{t('ajoutTexte', { reseau: reseau.nom })}</Bandeau>
      </FormulaireReglages>
    );
  }
  if (vue !== 'liste') {
    const { idAdresseReserve: idEntite, adresse } = vue;
    return (
      <FormulaireMotif
        action={commun('soumettre')}
        enCours={demande.isPending}
        erreur={demande.error ? messageErreur(demande.error) : undefined}
        surFermeture={() => setVue('liste')}
        surEnvoi={(motif) =>
          demande.mutate(
            {
              motif,
              modifications: [{ entite: 'adressesReserve', idEntite, valeurs: { estActive: true } }],
              creations: [],
            },
            {
              onSuccess: (modifications) => {
                surAnnonce(annoncer(modifications));
                surFermeture();
              },
            },
          )
        }
      >
        <p className="text-body-small text-text-2">{t('activationTexte')}</p>
        <code className="rounded-sm bg-surface-2 p-3 text-body-small break-all">{adresse}</code>
      </FormulaireMotif>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {test.error && <Bandeau ton="erreur">{messageErreur(test.error)}</Bandeau>}
      {adresses.length === 0 && <p className="text-body-small text-text-2">{t('aucune')}</p>}
      <ul>
        {adresses.map((adresse) => (
          <LigneAdresse
            key={adresse.idAdresseReserve}
            adresse={adresse}
            enAttente={
              enAttente?.some((m) => m.entite === 'adressesReserve' && m.idEntite === adresse.idAdresseReserve) ?? false
            }
            testEnCours={test.isPending && test.variables === adresse.idAdresseReserve}
            surTest={peutAgir ? () => test.mutate(adresse.idAdresseReserve) : undefined}
            surActivation={peutAgir ? () => setVue(adresse) : undefined}
          />
        ))}
      </ul>
      {peutAgir && (
        <Bouton variante="secondaire" onClick={() => setVue('ajout')}>
          <PlusIcon className="size-5" weight="bold" aria-hidden />
          {t('ajouter')}
        </Bouton>
      )}
    </div>
  );
}

interface PropsLigne {
  adresse: Adresse;
  enAttente: boolean;
  testEnCours: boolean;
  surTest?: () => void;
  surActivation?: () => void;
}

function LigneAdresse({ adresse, enAttente, testEnCours, surTest, surActivation }: PropsLigne) {
  const t = useTranslations('configuration.adresses');
  const commun = useTranslations('configuration');
  const format = useFormatter();
  const { libelle, estActive, dateDerniereVerification: testee } = adresse;
  return (
    <li className="flex flex-col gap-2 border-b border-divider py-3 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-body-small font-semibold">{libelle}</p>
        <EtiquetteAdresse adresse={adresse} />
      </div>
      <code className="text-body-small break-all text-text-2">{adresse.adresse}</code>
      <p className="text-caption text-text-2">
        {testee ? t('testeeLe', { date: format.dateTime(new Date(testee), { dateStyle: 'long' }) }) : t('jamaisTestee')}
      </p>
      {enAttente ? (
        <p className="text-caption text-warning">{commun('ligneEnAttente')}</p>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          {surTest && !testee && (
            <Bouton variante="contour" taille="compact" chargement={testEnCours} onClick={surTest}>
              {t('attester')}
            </Bouton>
          )}
          {surActivation && testee && !estActive && (
            <Bouton taille="compact" onClick={surActivation}>
              {t('activer')}
            </Bouton>
          )}
        </div>
      )}
    </li>
  );
}

export function EtiquetteAdresse({ adresse }: { adresse: Adresse | undefined }) {
  const t = useTranslations('configuration.adresses.etats');
  if (!adresse) return <Etiquette ton="muted">{t('aConfigurer')}</Etiquette>;
  if (adresse.estActive) return <Etiquette ton="success">{t('active')}</Etiquette>;
  return adresse.dateDerniereVerification ? (
    <Etiquette ton="info">{t('testee')}</Etiquette>
  ) : (
    <Etiquette ton="warning">{t('aTester')}</Etiquette>
  );
}
