'use client';

import { ShieldCheckIcon } from '@phosphor-icons/react/ssr';
import { useMutation } from '@tanstack/react-query';
import { useLocale, useNow, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, BoutonTexte } from '@/components/ui/Bouton';
import { Pastille } from '@/components/ui/Pastille';
import { SaisieCode } from '@/components/ui/SaisieCode';
import { useCompte, useParametreNombre } from '@/hooks/useDonnees';
import { useActionOperation } from '@/hooks/useEchange';
import { useMessageErreur } from '@/hooks/useErreurs';
import { servicesOperation, type DetailOperation } from '@/lib/api/services';
import { abregerAdresse, formaterAvecUnite, formaterDuree } from '@/lib/format';

interface Props {
  operation: DetailOperation;
  surConfirmation?: (operation: DetailOperation) => void;
  surAnnulation?: () => void;
}

/** Code reçu par email, sans lequel l'équipe ne voit pas la demande de retrait. */
export function CodeRetrait({ operation, surConfirmation, surAnnulation }: Props) {
  const t = useTranslations('client.echange.retirer');
  const langue = useLocale();
  const messageErreur = useMessageErreur();
  const { data: compte } = useCompte();
  const delaiRenvoi = useParametreNombre('codes.delaiRenvoiSecondes');
  const [code, setCode] = useState('');
  const { reference, dateCreation, montantCrypto, symbole, adresse } = operation;
  const maintenant = useNow({ updateInterval: 1000 }).getTime();
  const [renvoiPossible, setRenvoiPossible] = useState<number>();
  // Le premier code part avec la demande.
  const ouverture = renvoiPossible ?? new Date(dateCreation).getTime() + (delaiRenvoi ?? 0) * 1000;
  const restant = Math.max(0, Math.ceil((ouverture - maintenant) / 1000));

  const confirmation = useActionOperation(() => servicesOperation.confirmer(reference, code), surConfirmation);
  const annulation = useActionOperation(() => servicesOperation.annuler(reference), surAnnulation);
  const renvoi = useMutation({
    mutationFn: () => servicesOperation.renvoyerCode(reference),
    onSuccess: ({ secondesAvantRenvoi }) => {
      setCode('');
      confirmation.reset();
      setRenvoiPossible(Date.now() + secondesAvantRenvoi * 1000);
    },
  });
  const erreur = confirmation.error ?? renvoi.error;

  return (
    <form
      className="flex flex-col gap-4 text-center"
      onSubmit={(evenement) => {
        evenement.preventDefault();
        confirmation.mutate(undefined, { onError: () => setCode('') });
      }}
    >
      <Pastille icone={ShieldCheckIcon} className="mx-auto" />
      <p className="text-body-small text-text-2">
        {t.rich('codeEnvoye', {
          email: compte?.emailMasque ?? '',
          montant: formaterAvecUnite(montantCrypto, symbole, langue),
          adresse: abregerAdresse(adresse ?? ''),
          fort: (texte) => <strong className="font-semibold text-text">{texte}</strong>,
        })}
      </p>
      <SaisieCode
        libelle={t('code')}
        valeur={code}
        surChangement={setCode}
        erreur={erreur ? messageErreur(erreur) : undefined}
        autoFocus
      />
      <BoutonTexte disabled={restant > 0 || renvoi.isPending} onClick={() => renvoi.mutate()}>
        {restant > 0 ? t('renvoyerDans', { temps: formaterDuree(restant) }) : t('renvoyer')}
      </BoutonTexte>
      {annulation.error && <Bandeau ton="erreur">{messageErreur(annulation.error)}</Bandeau>}
      <Bouton type="submit" chargement={confirmation.isPending} disabled={code.length < 6}>
        {t('confirmer')}
      </Bouton>
      <Bouton variante="contour" chargement={annulation.isPending} onClick={() => annulation.mutate(undefined)}>
        {t('annuler')}
      </Bouton>
    </form>
  );
}
