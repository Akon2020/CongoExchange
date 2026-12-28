import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Champ } from '@/components/ui/Champ';
import { Radio } from '@/components/ui/Controles';
import { Drapeau } from '@/components/ui/Drapeau';
import { Feuille } from '@/components/ui/Feuille';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { CaretDownIcon, GlobeHemisphereWestIcon, MagnifyingGlassIcon, WarningCircleIcon } from '@/components/ui/icones';
import { creerStyles, radius, size, space, useTheme } from '@/theme';
import type { Pays } from './types';

interface PropsSelecteur {
  pays: Pays[];
  valeur: string;
  surChangement: (code: string) => void;
  erreur?: string;
  /** Pays de résidence par défaut. */
  libelle?: string;
  /** Propose aussi les pays fermés aux inscriptions. */
  tousOuverts?: boolean;
}

const normaliser = (texte: string) =>
  texte
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

export function SelecteurPays({ pays, valeur, surChangement, erreur, libelle: nomme, tousOuverts }: PropsSelecteur) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const [ouvert, setOuvert] = useState(false);
  const [recherche, setRecherche] = useState('');
  const choisi = pays.find(({ codeIso2 }) => codeIso2 === valeur);
  const libelle = nomme ?? t('authentification.inscription.pays');
  const filtre = normaliser(recherche.trim());
  const visibles = pays.filter(
    ({ nom, indicatifTelephonique }) => normaliser(nom).includes(filtre) || indicatifTelephonique.includes(filtre),
  );

  const fermer = () => {
    setOuvert(false);
    setRecherche('');
  };

  return (
    <View style={styles.bloc}>
      <Texte variante="label" couleur="text2">
        {libelle}
      </Texte>
      <Pression
        accessibilityLabel={`${libelle}, ${choisi?.nom ?? t('authentification.inscription.choisirPays')}`}
        accessibilityHint={erreur}
        onPress={() => setOuvert(true)}
        style={[styles.cadre, Boolean(erreur) && styles.erreur]}
      >
        {choisi ? (
          <Drapeau code={choisi.codeIso2} />
        ) : (
          <GlobeHemisphereWestIcon size={20} color={couleurs.text2} />
        )}
        <Texte couleur={choisi ? 'text' : 'text3'} style={styles.nom}>
          {choisi?.nom ?? t('authentification.inscription.choisirPays')}
        </Texte>
        <CaretDownIcon size={18} color={couleurs.text2} />
      </Pression>
      {erreur && (
        <View style={styles.message}>
          <WarningCircleIcon size={16} color={couleurs.danger} weight="fill" />
          <Texte variante="caption" couleur="danger">
            {erreur}
          </Texte>
        </View>
      )}
      <Feuille ouverte={ouvert} surFermeture={fermer} titre={libelle} hauteur="85%">
        <Champ
          libelle={t('authentification.inscription.rechercherPays')}
          icone={MagnifyingGlassIcon}
          value={recherche}
          onChangeText={setRecherche}
          autoCorrect={false}
        />
        <View accessibilityRole="radiogroup" accessibilityLabel={libelle} style={styles.liste}>
          {visibles.map(({ codeIso2, nom, indicatifTelephonique, inscriptionsOuvertes }) => {
            const ouverte = tousOuverts || inscriptionsOuvertes;
            return (
              <Pression
                key={codeIso2}
                accessibilityRole="radio"
                accessibilityLabel={`${nom}, ${indicatifTelephonique}`}
                accessibilityState={{ checked: codeIso2 === valeur, disabled: !ouverte }}
                disabled={!ouverte}
                onPress={() => {
                  surChangement(codeIso2);
                  fermer();
                }}
                style={[styles.ligne, !ouverte && styles.ferme]}
              >
                <Drapeau code={codeIso2} />
                <View style={styles.nom}>
                  <Texte variante="subtitle">{nom}</Texte>
                  {!ouverte && (
                    <Texte variante="caption" couleur="text3">
                      {t('authentification.inscription.paysFerme')}
                    </Texte>
                  )}
                </View>
                <Texte variante="bodySmall" couleur="text2">
                  {indicatifTelephonique}
                </Texte>
                <Radio actif={codeIso2 === valeur} />
              </Pression>
            );
          })}
          {visibles.length === 0 && (
            <Texte variante="bodySmall" couleur="text2" centre style={styles.vide}>
              {t('authentification.inscription.aucunPays')}
            </Texte>
          )}
        </View>
      </Feuille>
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  bloc: { gap: space[1] },
  cadre: {
    minHeight: size.input,
    paddingHorizontal: space[3],
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: couleurs.surface2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  erreur: { borderColor: couleurs.danger },
  nom: { flex: 1 },
  message: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liste: { marginTop: space[1] },
  ligne: {
    minHeight: size.input,
    paddingVertical: space[1],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    borderBottomWidth: 1,
    borderBottomColor: couleurs.divider,
  },
  ferme: { opacity: 0.5 },
  vide: { paddingVertical: space[5] },
}));
