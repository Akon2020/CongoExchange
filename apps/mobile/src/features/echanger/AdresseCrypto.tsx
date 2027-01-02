import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Champ } from '@/components/ui/Champ';
import { Puce } from '@/components/ui/Controles';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { ClipboardTextIcon, ScanIcon, type Icone } from '@/components/ui/icones';
import { creerStyles, radius, space, useTheme } from '@/theme';
import { ressembleAdresse } from '@/utils/adresses';
import { LecteurQr } from './LecteurQr';
import type { Crypto } from './requetes';

type Reseau = Crypto['reseaux'][number];

interface PropsReseau {
  reseaux: Reseau[];
  valeur: string;
  surChoix: (code: string) => void;
}

/** Réseaux ouverts pour cette crypto. Un réseau seul n'est pas un choix : il reste écrit. */
export function ChoixReseau({ reseaux, valeur, surChoix }: PropsReseau) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: space[1] }}>
      <Texte variante="label" couleur="text2">
        {t('echange.reseau')}
      </Texte>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
        {reseaux.map(({ code, nom }) => (
          <Puce key={code} libelle={nom} active={code === valeur} onPress={() => surChoix(code)} />
        ))}
      </View>
    </View>
  );
}

interface PropsAdresse {
  libelle: string;
  reseau: string;
  valeur: string;
  surSaisie: (adresse: string) => void;
  /** Refus de l'API. */
  refusee?: boolean;
}

export function ChampAdresse({ libelle, reseau, valeur, surSaisie, refusee = false }: PropsAdresse) {
  const { t } = useTranslation();
  const [quittee, setQuittee] = useState(false);
  const [lecteur, setLecteur] = useState(false);
  const [collageVide, setCollageVide] = useState(false);
  const plausible = ressembleAdresse(reseau, valeur);
  const invalide = refusee || (quittee && valeur !== '' && !plausible);

  // Une adresse n'a jamais d'espace : ceux d'un copier-coller sont retirés.
  const ecrire = (texte: string) => {
    setCollageVide(false);
    surSaisie(texte.replace(/\s/g, ''));
  };
  const coller = async () => {
    const texte = (await Clipboard.getStringAsync().catch(() => '')).trim();
    if (!texte) return setCollageVide(true);
    ecrire(texte);
    setQuittee(true);
  };
  return (
    <View style={{ gap: space[2] }}>
      <Champ
        libelle={libelle}
        value={valeur}
        onChangeText={ecrire}
        onFocus={() => setQuittee(false)}
        onBlur={() => setQuittee(true)}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        maxLength={128}
        valide={plausible && !refusee}
        aide={collageVide ? t('echange.collageVide') : plausible ? t('echange.adressePlausible', { reseau }) : undefined}
        erreur={invalide ? t('echange.adresseInvalide', { reseau }) : undefined}
      />
      <View style={{ flexDirection: 'row', gap: space[2] }}>
        <Raccourci libelle={t('echange.coller')} icone={ClipboardTextIcon} onPress={() => void coller()} />
        <Raccourci libelle={t('echange.scanner')} icone={ScanIcon} onPress={() => setLecteur(true)} />
      </View>
      {lecteur && (
        <LecteurQr
          surFermeture={() => setLecteur(false)}
          surLecture={(adresse) => {
            setLecteur(false);
            ecrire(adresse);
            setQuittee(true);
          }}
        />
      )}
    </View>
  );
}

function Raccourci({ libelle, icone: IconeRaccourci, onPress }: { libelle: string; icone: Icone; onPress: () => void }) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  return (
    <Pression accessibilityLabel={libelle} onPress={onPress} style={styles.raccourci}>
      <IconeRaccourci size={18} color={couleurs.text} weight="bold" />
      <Texte variante="subtitle">{libelle}</Texte>
    </Pression>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  raccourci: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: couleurs.surface2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[1],
  },
}));
