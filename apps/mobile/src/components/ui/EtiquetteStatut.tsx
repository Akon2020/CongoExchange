import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { creerStyles, operationStatus, radius, useTheme, type OperationStatus, type ThemeColors } from '@/theme';
import { Texte } from './Texte';
import {
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  CircleDashedIcon,
  HourglassMediumIcon,
  PaperPlaneTiltIcon,
  ProhibitIcon,
  ShieldCheckIcon,
  XCircleIcon,
  type Icone,
} from './icones';

type NomIcone = (typeof operationStatus)[OperationStatus]['icon'];
type Ton = (typeof operationStatus)[OperationStatus]['tone'];

const ICONES: Record<NomIcone, Icone> = {
  ArrowsClockwise: ArrowsClockwiseIcon,
  CheckCircle: CheckCircleIcon,
  CircleDashed: CircleDashedIcon,
  HourglassMedium: HourglassMediumIcon,
  PaperPlaneTilt: PaperPlaneTiltIcon,
  Prohibit: ProhibitIcon,
  ShieldCheck: ShieldCheckIcon,
  XCircle: XCircleIcon,
};

const TONS: Record<Ton, [fond: keyof ThemeColors, couleur: keyof ThemeColors]> = {
  neutral: ['surface2', 'text2'],
  // `text3` sur `surface2` reste juste sous le contraste AA (4,497 pour 4,5).
  muted: ['surface2', 'text2'],
  info: ['infoSoft', 'info'],
  warning: ['warningSoft', 'warning'],
  success: ['successSoft', 'success'],
  danger: ['dangerSoft', 'danger'],
};

export function EtiquetteStatut({ statut }: { statut: OperationStatus }) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const { t } = useTranslation();
  const { icon, tone } = operationStatus[statut];
  const [fond, couleur] = TONS[tone];
  const IconeStatut = ICONES[icon];
  return (
    <View style={[styles.etiquette, { backgroundColor: couleurs[fond] }]}>
      <IconeStatut size={14} color={couleurs[couleur]} weight="fill" />
      <Texte variante="label" couleur={couleur} style={styles.texte}>
        {t(`statuts.${statut}`)}
      </Texte>
    </View>
  );
}

const useStyles = creerStyles(() => ({
  etiquette: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  texte: { fontSize: 12 },
}));
