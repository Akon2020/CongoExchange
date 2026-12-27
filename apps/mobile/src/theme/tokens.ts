// Fichier généré par `npm run tokens`. Ne pas modifier à la main.

// Congo Exchange, design tokens v1.0
// Police : npx expo install @expo-google-fonts/figtree expo-font
// Icones : npx expo install phosphor-react-native react-native-svg

export const brand = {
  yellowKivu: "#FFC700",
  yellowPressed: "#E6B000",
  yellowSoft: "#FFF4C2",
  nightCongo: "#0E1B3D",
  nightDeep: "#070D1D",
  goldRing: "#E5B200",
  waveYellow: "#F7C600",
  waveRed: "#C8102E",
  waveBlue: "#1E6FD9",
  heroGradient: ["#1A2E66", "#0E1B3D", "#0A1430"],
} as const;

export const lightColors = {
  bg: "#F4F6FA",
  bgElevated: "#FFFFFF",
  surface: "#FFFFFF",
  surface2: "#EEF1F7",
  surface3: "#E3E8F1",
  border: "#DDE3EC",
  divider: "#EBEEF4",
  text: "#0E1B3D",
  text2: "#4E5B78",
  text3: "#646E88",
  textDisabled: "#B8C0CF",
  primary: "#FFC700",
  primaryPressed: "#E6B000",
  onPrimary: "#0A1228",
  primarySoft: "#FFF4C2",
  primaryText: "#8A6700",
  brand: "#0E1B3D",
  onBrand: "#F3F5FA",
  success: "#087A45",
  successSoft: "#E3F7EC",
  danger: "#C9353B",
  dangerSoft: "#FDECEC",
  warning: "#A35A00",
  warningSoft: "#FFF1DC",
  info: "#1A5FCC",
  infoSoft: "#E6F0FF",
  scrim: "rgba(14,27,61,0.45)",
  navBackground: "rgba(255,255,255,0.94)",
} as const;

export const darkColors = {
  bg: "#070D1D",
  bgElevated: "#111B35",
  surface: "#0F1830",
  surface2: "#152140",
  surface3: "#1C2A4D",
  border: "#22305A",
  divider: "#18244A",
  text: "#F3F5FA",
  text2: "#A6B0C8",
  text3: "#7F8AA6",
  textDisabled: "#465170",
  primary: "#FFC700",
  primaryPressed: "#E6B000",
  onPrimary: "#0A1228",
  primarySoft: "rgba(255,199,0,0.14)",
  primaryText: "#FFD43B",
  brand: "#0E1B3D",
  onBrand: "#F3F5FA",
  success: "#2BD083",
  successSoft: "rgba(43,208,131,0.14)",
  danger: "#F26A6E",
  dangerSoft: "rgba(242,106,110,0.14)",
  warning: "#FFA53D",
  warningSoft: "rgba(255,165,61,0.14)",
  info: "#5A9BFF",
  infoSoft: "rgba(90,155,255,0.14)",
  scrim: "rgba(3,7,16,0.6)",
  navBackground: "rgba(15,24,48,0.92)",
} as const;

export type ThemeColors = { [K in keyof typeof lightColors]: string };

export const fontFiles = {
  "400": "Figtree_400Regular",
  "500": "Figtree_500Medium",
  "600": "Figtree_600SemiBold",
  "700": "Figtree_700Bold",
  "800": "Figtree_800ExtraBold",
} as const;

// Tous les montants : fontVariant: ['tabular-nums']
export const typography = {
  display: {
    fontFamily: "Figtree_800ExtraBold",
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -0.8,
  },
  h1: {
    fontFamily: "Figtree_800ExtraBold",
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
  },
  h2: {
    fontFamily: "Figtree_700Bold",
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.2,
  },
  h3: {
    fontFamily: "Figtree_700Bold",
    fontSize: 18,
    lineHeight: 24,
  },
  subtitle: {
    fontFamily: "Figtree_600SemiBold",
    fontSize: 16,
    lineHeight: 22,
  },
  body: {
    fontFamily: "Figtree_400Regular",
    fontSize: 15,
    lineHeight: 22,
  },
  bodySmall: {
    fontFamily: "Figtree_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  label: {
    fontFamily: "Figtree_600SemiBold",
    fontSize: 13,
    lineHeight: 16,
  },
  caption: {
    fontFamily: "Figtree_500Medium",
    fontSize: 12,
    lineHeight: 16,
  },
  overline: {
    fontFamily: "Figtree_700Bold",
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  button: {
    fontFamily: "Figtree_700Bold",
    fontSize: 16,
    lineHeight: 20,
  },
  amountXL: {
    fontFamily: "Figtree_800ExtraBold",
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -1,
  },
} as const;

export const space = {
  "0": 4,
  "1": 8,
  "2": 12,
  "3": 16,
  "4": 20,
  "5": 24,
  "6": 32,
  "7": 40,
  "8": 48,
  screenPadding: 20,
  cardGap: 16,
} as const;

export const radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  full: 999,
} as const;

export const size = {
  statusBar: 36,
  topBar: 60,
  button: 54,
  input: 56,
  listRow: 64,
  touchMin: 48,
  navBar: 72,
  navBarInset: 12,
  icon: 24,
  iconSmall: 18,
} as const;

export const elevation = {
  level0: {},
  level1: { shadowColor: '#0E1B3D', shadowOpacity: 0.06, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  level2: { shadowColor: '#0E1B3D', shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 12 }, elevation: 8 },
  level3: { shadowColor: '#0E1B3D', shadowOpacity: 0.28, shadowRadius: 18, shadowOffset: { width: 0, height: 16 }, elevation: 12 },
} as const;

export const motion = {
  fast: 120,
  base: 200,
  slow: 280,
  sheet: 280,
  easingStandard: "cubic-bezier(0.2, 0, 0, 1)",
  easingExit: "cubic-bezier(0.3, 0, 1, 1)",
  pressScale: 0.97,
} as const;

export type OperationStatus = "initie" | "enAttentePaiement" | "paiementDeclare" | "enVerification" | "enTraitement" | "termine" | "confirme" | "echoue" | "annule";
export const operationStatus = {
  initie: {
    label: "Initié",
    icon: "CircleDashed",
    tone: "neutral",
  },
  enAttentePaiement: {
    label: "En attente de paiement",
    icon: "HourglassMedium",
    tone: "warning",
  },
  paiementDeclare: {
    label: "Paiement déclaré",
    icon: "PaperPlaneTilt",
    tone: "info",
  },
  enVerification: {
    label: "En vérification",
    icon: "ShieldCheck",
    tone: "info",
  },
  enTraitement: {
    label: "En traitement",
    icon: "ArrowsClockwise",
    tone: "info",
  },
  termine: {
    label: "Terminé",
    icon: "CheckCircle",
    tone: "success",
  },
  confirme: {
    label: "Confirmé",
    icon: "CheckCircle",
    tone: "success",
  },
  echoue: {
    label: "Échoué",
    icon: "XCircle",
    tone: "danger",
  },
  annule: {
    label: "Annulé",
    icon: "Prohibit",
    tone: "muted",
  },
} as const;

export const themes = { light: lightColors, dark: darkColors } as const;
export type ThemeName = keyof typeof themes;
