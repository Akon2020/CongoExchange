import { Text, type TextProps } from 'react-native';
import { typography, useTheme, type ThemeColors } from '@/theme';

export interface PropsTexte extends TextProps {
  variante?: keyof typeof typography;
  couleur?: keyof ThemeColors;
  centre?: boolean;
}

export function Texte({ variante = 'body', couleur = 'text', centre, style, ...props }: PropsTexte) {
  const { couleurs } = useTheme();
  return (
    <Text
      {...props}
      style={[
        typography[variante],
        { color: couleurs[couleur], fontVariant: ['tabular-nums'] },
        centre && { textAlign: 'center' },
        style,
      ]}
    />
  );
}
