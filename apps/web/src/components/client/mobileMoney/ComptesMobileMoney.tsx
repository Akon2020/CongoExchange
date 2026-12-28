'use client';

import { PlusIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, BoutonTexte } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { SqueletteLignes } from '@/components/ui/Etats';
import { Feuille } from '@/components/ui/Feuille';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { useActionComptes, useComptesMobileMoney } from '@/hooks/useEchange';
import { useMessageErreur } from '@/hooks/useErreurs';
import { servicesMobileMoney, type CompteMobileMoney } from '@/lib/api/services';
import { AjoutCompte } from './AjoutCompte';

export function ComptesMobileMoney() {
  const t = useTranslations('client.mobileMoney');
  const { data: comptes, error, refetch } = useComptesMobileMoney();
  const [ajout, setAjout] = useState(false);
  const [modifie, setModifie] = useState<CompteMobileMoney>();
  const [remplace, setRemplace] = useState<CompteMobileMoney>();
  return (
    <Carte>
      <h2 className="mb-2 text-h3">{t('titre')}</h2>
      {error && <ErreurChargement erreur={error} surNouvelEssai={refetch} />}
      {!comptes && !error && <SqueletteLignes nombre={2} />}
      {comptes?.length === 0 && <p className="mb-4 text-body-small text-text-2">{t('aucun')}</p>}
      {comptes && comptes.length > 0 && (
        <ul className="mb-4">
          {comptes.map((compte) => (
            <li
              key={compte.idCompteMobileMoney}
              className="flex min-h-16 items-center gap-3 border-b border-divider py-2 last:border-b-0"
            >
              <PastilleOperateur nom={compte.operateur.nom} couleur={compte.operateur.couleurMarque} />
              <div className="min-w-0 flex-1">
                <p className="text-body-small font-semibold">{compte.operateur.nom}</p>
                <p className="text-caption font-normal text-text-2">
                  {[
                    compte.numeroMasque,
                    compte.estParDefaut && t('parDefaut'),
                    !compte.estDisponible && t('indisponible'),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <BoutonTexte
                aria-label={t('modifierCompte', { nom: compte.operateur.nom, numero: compte.numeroMasque })}
                onClick={() => setModifie(compte)}
              >
                {t('modifier')}
              </BoutonTexte>
            </li>
          ))}
        </ul>
      )}
      {comptes && (
        <Bouton variante="contour" className="w-full" onClick={() => setAjout(true)}>
          <PlusIcon className="size-4.5" weight="bold" aria-hidden />
          {t('ajouter')}
        </Bouton>
      )}
      <AjoutCompte ouverte={ajout} surFermeture={() => setAjout(false)} />
      <AjoutCompte ouverte={remplace !== undefined} surFermeture={() => setRemplace(undefined)} remplace={remplace} />
      <Feuille
        ouverte={modifie !== undefined}
        surFermeture={() => setModifie(undefined)}
        titre={modifie?.operateur.nom ?? ''}
      >
        {modifie && (
          <Gestion
            compte={modifie}
            surFin={() => setModifie(undefined)}
            surChangement={() => {
              setModifie(undefined);
              setRemplace(modifie);
            }}
          />
        )}
      </Feuille>
    </Carte>
  );
}

interface PropsGestion {
  compte: CompteMobileMoney;
  surFin: () => void;
  surChangement: () => void;
}

function Gestion({ compte: { idCompteMobileMoney, numeroMasque, estParDefaut }, surFin, surChangement }: PropsGestion) {
  const t = useTranslations('client.mobileMoney');
  const messageErreur = useMessageErreur();
  const [suppression, setSuppression] = useState(false);
  const defaut = useActionComptes(() => servicesMobileMoney.choisirParDefaut(idCompteMobileMoney), surFin);
  const retrait = useActionComptes(() => servicesMobileMoney.retirer(idCompteMobileMoney), surFin);
  const erreur = defaut.error ?? retrait.error;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-body-small text-text-2">{suppression ? t('supprimerTexte') : numeroMasque}</p>
      {erreur && <Bandeau ton="erreur">{messageErreur(erreur)}</Bandeau>}
      {suppression ? (
        <>
          <Bouton variante="danger" chargement={retrait.isPending} onClick={() => retrait.mutate(undefined)}>
            {t('supprimer')}
          </Bouton>
          <Bouton variante="contour" onClick={() => setSuppression(false)}>
            {t('garder')}
          </Bouton>
        </>
      ) : (
        <>
          {!estParDefaut && (
            <Bouton variante="secondaire" chargement={defaut.isPending} onClick={() => defaut.mutate(undefined)}>
              {t('utiliserParDefaut')}
            </Bouton>
          )}
          <Bouton variante="secondaire" onClick={surChangement}>
            {t('changer')}
          </Bouton>
          <Bouton variante="danger" onClick={() => setSuppression(true)}>
            {t('supprimer')}
          </Bouton>
        </>
      )}
    </div>
  );
}
