import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { ChampMotDePasse } from '@/components/ui/ChampMotDePasse';
import { DeviceMobileIcon } from '@/components/ui/icones';
import { cle, useMessageErreur } from '@/hooks/useErreurs';
import { ChampControle } from '../ChampControle';
import type { Confirmation } from './services';

interface PropsConfirmation {
  titre: string;
  /** Au-dessus des champs : étape, conséquences de l'action. */
  children: ReactNode;
  /** Vrai si l'application d'authentification est active : l'API exige alors son code. */
  avecCode: boolean;
  libelleEnvoi: string;
  danger?: boolean;
  surConfirmation: (confirmation: Confirmation) => Promise<unknown>;
}

const schemaDe = (avecCode: boolean) =>
  z.object({
    motDePasse: z.string().min(1, cle('requis')),
    code: avecCode
      ? z
          .string()
          .trim()
          .regex(/^(\d{6}|[A-Za-z0-9]{4}-?[A-Za-z0-9]{4})$/, cle('codeApplication'))
      : z.string(),
  });

/** Redemande le mot de passe avant une action sensible. */
export function FormulaireConfirmation(props: PropsConfirmation) {
  const { titre, children, avecCode, libelleEnvoi, danger = false, surConfirmation } = props;
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  const [erreur, setErreur] = useState<string>();
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm({ resolver: zodResolver(schemaDe(avecCode)), defaultValues: { motDePasse: '', code: '' } });

  const envoyer = handleSubmit(async ({ motDePasse, code }) => {
    setErreur(undefined);
    try {
      await surConfirmation({ motDePasse, ...(avecCode ? { code } : {}) });
    } catch (e) {
      setErreur(messageErreur(e));
    }
  });

  return (
    <EcranEmpile
      titre={titre}
      pied={
        <Bouton
          libelle={libelleEnvoi}
          variante={danger ? 'danger' : 'principal'}
          chargement={isSubmitting}
          onPress={() => void envoyer()}
        />
      }
    >
      {children}
      {erreur && <Bandeau ton="erreur" texte={erreur} />}
      <ChampControle
        control={control}
        name="motDePasse"
        composant={ChampMotDePasse}
        libelle={t('motDePasse.actuel')}
        autoComplete="current-password"
        textContentType="password"
      />
      {avecCode && (
        <ChampControle
          control={control}
          name="code"
          libelle={t('securite.application.code')}
          aide={t('securite.application.codeAide')}
          icone={DeviceMobileIcon}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="one-time-code"
          maxLength={9}
        />
      )}
    </EcranEmpile>
  );
}
