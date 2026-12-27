import { useState, type ComponentProps, type ReactNode } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { creerStyles, radius, size, space, typography, useTheme } from '@/theme';
import { Texte } from './Texte';
import { CheckCircleIcon, LockSimpleIcon, WarningCircleIcon, type Icone } from './icones';

export interface PropsChamp extends Omit<TextInputProps, 'style' | 'editable'> {
  ref?: ComponentProps<typeof TextInput>['ref'];
  libelle: string;
  icone?: Icone;
  /** Remplace l'icône, par exemple par l'indicatif du pays. */
  avant?: ReactNode;
  /** À droite de la saisie, par exemple le bouton qui montre le mot de passe. */
  apres?: ReactNode;
  aide?: string;
  /** Message, ou `true` pour signaler le champ quand le message est ailleurs. */
  erreur?: string | true;
  valide?: boolean;
  desactive?: boolean;
}

export function Champ({
  libelle,
  icone: IconeChamp,
  avant,
  apres,
  aide,
  erreur,
  valide = false,
  desactive = false,
  onFocus,
  onBlur,
  ...props
}: PropsChamp) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const [actif, setActif] = useState(false);
  const message = typeof erreur === 'string' ? erreur : aide;

  return (
    <View style={styles.bloc}>
      <Texte variante="label" couleur="text2">
        {libelle}
      </Texte>
      <View
        style={[
          styles.cadre,
          valide && styles.valide,
          Boolean(erreur) && styles.erreur,
          actif && styles.actif,
          desactive && styles.desactive,
        ]}
      >
        {avant ?? (IconeChamp && <IconeChamp size={20} color={couleurs.text2} />)}
        <TextInput
          {...props}
          editable={!desactive}
          accessibilityLabel={libelle}
          accessibilityHint={message}
          accessibilityState={{ disabled: desactive }}
          placeholderTextColor={couleurs.text3}
          selectionColor={couleurs.primary}
          onFocus={(evenement) => {
            setActif(true);
            onFocus?.(evenement);
          }}
          onBlur={(evenement) => {
            setActif(false);
            onBlur?.(evenement);
          }}
          style={styles.saisie}
        />
        {desactive ? (
          <LockSimpleIcon size={20} color={couleurs.text3} />
        ) : (
          valide && <CheckCircleIcon size={20} color={couleurs.success} weight="fill" />
        )}
        {apres}
      </View>
      {message && (
        <View style={styles.message} accessibilityLiveRegion={message === erreur ? 'polite' : 'none'}>
          {message === erreur && <WarningCircleIcon size={16} color={couleurs.danger} weight="fill" />}
          <Texte variante="caption" couleur={message === erreur ? 'danger' : 'text3'} style={styles.texteMessage}>
            {message}
          </Texte>
        </View>
      )}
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
  valide: { borderColor: couleurs.success },
  erreur: { borderColor: couleurs.danger },
  actif: { borderColor: couleurs.primary, backgroundColor: couleurs.bgElevated },
  desactive: { opacity: 0.6 },
  // Sans interligne : iOS décale sinon le texte vers le bas du champ.
  saisie: {
    flex: 1,
    paddingVertical: space[2],
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    color: couleurs.text,
  },
  message: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  texteMessage: { flex: 1 },
}));
