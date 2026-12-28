import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { BoutonPilule } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Texte } from '@/components/ui/Texte';
import { HourglassMediumIcon } from '@/components/ui/icones';
import { ouvrirDetail } from '@/features/operations/LigneOperation';
import type { Operation } from '@/features/operations/requetes';
import { useMaintenant } from '@/hooks/useMaintenant';
import { usePreferences } from '@/services/preferences';
import { useEnLigne } from '@/services/reseau';
import { creerStyles, radius, space, useTheme } from '@/theme';
import { formaterMontant } from '@/utils/montants';

/** Rappelle un achat dont le paiement est attendu, tant qu'il peut encore être payé. */
export function RappelAchat({ achat }: { achat: Operation }) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const maintenant = useMaintenant();
  const enLigne = useEnLigne();
  if (!achat.codeDevise) return null;
  const reste = achat.dateExpiration && new Date(achat.dateExpiration).getTime() - maintenant;
  // Passé ce délai, il ne faut plus payer : l'API va annuler l'achat.
  if (reste !== null && reste !== '' && reste <= 0) return null;
  const montant = formaterMontant(achat.montantTotal, achat.codeDevise, langue);
  const details = [
    achat.tiers ? t('accueil.attente.montant', { montant, moyen: achat.tiers }) : montant,
    reste && t('accueil.attente.expire', { count: Math.ceil(reste / 60_000) }),
  ];
  return (
    <Carte style={styles.carte}>
      <View style={styles.pastille}>
        <HourglassMediumIcon size={22} color={couleurs.warning} weight="fill" />
      </View>
      <View style={styles.textes}>
        <Texte variante="subtitle" style={styles.titre}>
          {t('accueil.attente.titre')}
        </Texte>
        <Texte variante="caption" couleur="text2" style={styles.detail}>
          {details.filter(Boolean).join(' · ')}
        </Texte>
      </View>
      <BoutonPilule
        libelle={t('accueil.attente.payer')}
        disabled={!enLigne}
        onPress={() => ouvrirDetail(achat)}
      />
    </Carte>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  carte: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  pastille: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.warningSoft,
  },
  textes: { flex: 1, gap: 2 },
  titre: { fontSize: 15, lineHeight: 18 },
  detail: { fontFamily: 'Figtree_400Regular' },
}));
