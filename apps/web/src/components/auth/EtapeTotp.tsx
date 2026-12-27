'use client';

import { DeviceMobileIcon, KeyIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Bouton } from '@/components/ui/Bouton';
import { Champ } from '@/components/ui/Champ';
import { SaisieCode } from '@/components/ui/SaisieCode';
import { useMessageErreur } from '@/hooks/useErreurs';
import { BoutonTexte, TitreAuth } from './elements';

const CODE_SECOURS = /^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/;

/** Code de l'application d'authentification, ou un code de secours si le téléphone manque. */
export function EtapeTotp({ surCode }: { surCode: (code: string) => Promise<unknown> }) {
  const t = useTranslations('authentification.deuxEtapes');
  const verification = useTranslations('authentification.verification');
  const validation = useTranslations('validation');
  const messageErreur = useMessageErreur();
  const [secours, setSecours] = useState(false);
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string>();
  const [envoi, setEnvoi] = useState(false);

  const changerMethode = () => {
    setSecours(!secours);
    setCode('');
    setErreur(undefined);
  };
  const verifier = async (evenement: FormEvent) => {
    evenement.preventDefault();
    if (secours && !CODE_SECOURS.test(code.trim())) {
      setErreur(validation('codeSecours'));
      return;
    }
    setEnvoi(true);
    setErreur(undefined);
    try {
      await surCode(code.trim());
    } catch (e) {
      setCode('');
      setErreur(messageErreur(e));
      setEnvoi(false);
    }
  };

  return (
    <>
      <TitreAuth
        pastille={{ icone: secours ? KeyIcon : DeviceMobileIcon }}
        titre={t('titre')}
        texte={secours ? t('texteSecours') : t('texte')}
      />
      <form onSubmit={(e) => void verifier(e)} noValidate className="flex flex-col gap-4">
        {secours ? (
          <Champ
            libelle={t('codeSecours')}
            icone={KeyIcon}
            placeholder="4F7K-2M9Q"
            value={code}
            onChange={({ target }) => setCode(target.value.toUpperCase())}
            maxLength={9}
            autoComplete="off"
            autoFocus
            erreur={erreur}
          />
        ) : (
          <SaisieCode
            libelle={verification('code')}
            valeur={code}
            surChangement={setCode}
            erreur={erreur}
            autoFocus
          />
        )}
        <Bouton type="submit" chargement={envoi} disabled={code.length < (secours ? 8 : 6)} className="mt-2">
          {verification('verifier')}
        </Bouton>
        <BoutonTexte onClick={changerMethode}>
          {secours ? t('utiliserApplication') : t('utiliserSecours')}
        </BoutonTexte>
      </form>
    </>
  );
}
