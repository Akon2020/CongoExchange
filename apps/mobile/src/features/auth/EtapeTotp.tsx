import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { TitrePage } from '@/components/metier/TitrePage';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Champ } from '@/components/ui/Champ';
import { LienTexte } from '@/components/ui/LienTexte';
import { SaisieCode } from '@/components/ui/SaisieCode';
import { KeyIcon } from '@/components/ui/icones';
import { useMessageErreur } from '@/hooks/useErreurs';
import { space } from '@/theme';
import { CODE_SECOURS } from './schemas';

/** Code de l'application d'authentification, ou un code de secours si elle n'est plus accessible. */
export function EtapeTotp({ surCode }: { surCode: (code: string) => Promise<unknown> }) {
  const { t } = useTranslation();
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
  const verifier = async () => {
    if (secours && !CODE_SECOURS.test(code.trim())) {
      setErreur(t('validation.codeSecours'));
      return;
    }
    setEnvoi(true);
    setErreur(undefined);
    try {
      await surCode(code.trim());
    } catch (e) {
      setCode('');
      setErreur(messageErreur(e));
    }
    setEnvoi(false);
  };

  return (
    <>
      <TitrePage
        titre={t('authentification.deuxEtapes.titre')}
        texte={t(secours ? 'authentification.deuxEtapes.texteSecours' : 'authentification.deuxEtapes.texte')}
      />
      {erreur && <Bandeau ton="erreur" texte={erreur} />}
      {secours ? (
        <Champ
          libelle={t('authentification.deuxEtapes.codeSecours')}
          icone={KeyIcon}
          placeholder="4F7K-2M9Q"
          value={code}
          onChangeText={(texte) => setCode(texte.toUpperCase())}
          maxLength={9}
          autoCapitalize="characters"
          autoCorrect={false}
          autoFocus
        />
      ) : (
        <SaisieCode
          libelle={t('authentification.verification.code')}
          valeur={code}
          surChangement={setCode}
          erreur={erreur !== undefined && code === ''}
          desactive={envoi}
        />
      )}
      <Bouton
        libelle={t('authentification.verification.verifier')}
        chargement={envoi}
        disabled={code.length < (secours ? 8 : 6)}
        onPress={() => void verifier()}
      />
      <View style={{ alignItems: 'center', paddingVertical: space[1] }}>
        <LienTexte
          libelle={t(
            secours ? 'authentification.deuxEtapes.utiliserApplication' : 'authentification.deuxEtapes.utiliserSecours',
          )}
          onPress={changerMethode}
        />
      </View>
    </>
  );
}
