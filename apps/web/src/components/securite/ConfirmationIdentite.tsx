'use client';

import { DeviceMobileIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Champ } from '@/components/ui/Champ';
import { ChampMotDePasse } from '@/components/ui/ChampMotDePasse';
import { useMessageErreur } from '@/hooks/useErreurs';

interface Props {
  texte?: string;
  /** Vrai si l'application est active : l'API exige alors son code. */
  avecCode: boolean;
  libelleEnvoi: string;
  danger?: boolean;
  surConfirmation: (confirmation: { motDePasse: string; code?: string }) => Promise<unknown>;
  annulation?: ReactNode;
}

/** Mot de passe, et code si nécessaire, avant une action sensible. */
export function ConfirmationIdentite({
  texte,
  avecCode,
  libelleEnvoi,
  danger = false,
  surConfirmation,
  annulation,
}: Props) {
  const t = useTranslations('securite');
  const messageErreur = useMessageErreur();
  const [motDePasse, setMotDePasse] = useState('');
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string>();
  const [envoi, setEnvoi] = useState(false);

  const confirmer = async (evenement: FormEvent) => {
    evenement.preventDefault();
    setEnvoi(true);
    setErreur(undefined);
    try {
      await surConfirmation({ motDePasse, ...(avecCode ? { code: code.trim() } : {}) });
    } catch (e) {
      setErreur(messageErreur(e));
      setCode('');
      setEnvoi(false);
    }
  };

  return (
    <form onSubmit={(e) => void confirmer(e)} className="flex flex-col gap-4">
      <p className="text-body text-text-2">{texte ?? t('confirmez')}</p>
      {erreur && <Bandeau ton="erreur">{erreur}</Bandeau>}
      <ChampMotDePasse
        libelle={t('motDePasse')}
        value={motDePasse}
        onChange={({ target }) => setMotDePasse(target.value)}
        autoComplete="current-password"
        required
      />
      {avecCode && (
        <Champ
          libelle={t('codeApplication')}
          icone={DeviceMobileIcon}
          value={code}
          onChange={({ target }) => setCode(target.value)}
          autoComplete="one-time-code"
          maxLength={9}
          pattern="\d{6}|[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}"
          required
        />
      )}
      <div className="mt-2 flex flex-col-reverse gap-2.5 tablette:flex-row tablette:justify-end">
        {annulation}
        <Bouton type="submit" variante={danger ? 'danger' : 'principal'} chargement={envoi}>
          {libelleEnvoi}
        </Bouton>
      </div>
    </form>
  );
}
