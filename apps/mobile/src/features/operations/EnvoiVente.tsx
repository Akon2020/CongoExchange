import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Champ } from '@/components/ui/Champ';
import { Texte } from '@/components/ui/Texte';
import { champRefuse, ecrireMontant } from '@/features/echanger/cotation';
import { EcranParcours, GrandMontant, Recapitulatif } from '@/features/echanger/elements';
import { servicesOperation, useActionOperation } from '@/features/echanger/requetes';
import { useMessageErreur } from '@/hooks/useErreurs';
import { usePreferences } from '@/services/preferences';
import { useEnLigne } from '@/services/reseau';
import { creerStyles, radius, space } from '@/theme';
import { normaliserDecimal } from '@/utils/montants';
import { Annulation } from './Annulation';
import { BoutonCopie } from './Lignes';
import { EnTeteOrdre } from './PaiementAchat';
import type { DetailOperation } from './requetes';

/** L'adresse où envoyer les cryptos d'une vente. */
export function EnvoiVente({ operation, surDeclaration }: { operation: DetailOperation; surDeclaration: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const enLigne = useEnLigne();
  const messageErreur = useMessageErreur();
  const [txid, setTxid] = useState('');
  const { reference, symbole, adresse, reseau, tiers, numeroMasque, montantTotal } = operation;
  const declaration = useActionOperation(
    () => servicesOperation.declarer(reference, { txid: txid.trim() || undefined }),
    surDeclaration,
  );
  const estRefuse = champRefuse(declaration.error, 'txid');
  if (!adresse || !reseau) return null;
  return (
    <EcranParcours
      titre={t('echanger.vendre.titre')}
      etape={{ numero: 3, total: 3, nom: t('echange.etapes.envoi') }}
      pied={
        <>
          <Bouton
            libelle={t('echange.envoiVente.jaiEnvoye', { symbole })}
            chargement={declaration.isPending}
            disabled={!enLigne}
            onPress={() => declaration.mutate()}
          />
          <Annulation operation={operation} />
        </>
      }
    >
      <EnTeteOrdre operation={operation} />
      <GrandMontant
        libelle={t('echange.envoiVente.envoyezExactement')}
        montant={ecrireMontant(montantTotal, symbole, langue)}
      />
      <View style={styles.adresse}>
        {/* Fond blanc dans les deux thèmes : un QR code clair sur fond sombre se lit mal. */}
        <View accessible accessibilityRole="image" accessibilityLabel={t('echange.envoiVente.qr')} style={styles.qr}>
          <QRCode value={adresse} size={132} ecl="M" />
        </View>
        <View style={{ flex: 1, gap: space[2] }}>
          <Texte variante="label" couleur="text2">
            {t('echange.envoiVente.adresse', { reseau: reseau.code })}
          </Texte>
          <Texte variante="label" selectable>
            {adresse}
          </Texte>
          <BoutonCopie valeur={adresse} libelle={t('echange.envoiVente.copierAdresse')} avecTexte />
        </View>
      </View>
      <View style={{ alignItems: 'center' }}>
        <BoutonCopie
          valeur={normaliserDecimal(montantTotal)}
          libelle={t('echange.envoiVente.copierMontant')}
          texte={t('echange.envoiVente.copierMontant')}
          avecTexte
        />
      </View>
      <Bandeau ton="attention" texte={t('echange.envoiVente.reseauUnique', { reseau: reseau.nom })} />
      <Champ
        libelle={t('echange.envoiVente.txid')}
        placeholder={t('echange.envoiVente.txidExemple')}
        value={txid}
        onChangeText={setTxid}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        maxLength={128}
        erreur={estRefuse ? t('echange.envoiVente.txidInvalide') : undefined}
      />
      {declaration.error && !estRefuse && <Bandeau ton="erreur" texte={messageErreur(declaration.error)} />}
      <Recapitulatif
        lignes={[
          {
            libelle: t('echange.vousRecevez'),
            valeur: ecrireMontant(operation.montantRecu, operation.uniteRecue, langue),
            fort: true,
          },
          { libelle: t('echange.recevoirSur'), valeur: [tiers, numeroMasque].filter(Boolean).join(' · ') },
        ]}
      />
    </EcranParcours>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  adresse: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  qr: {
    padding: space[2],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: couleurs.border,
    backgroundColor: '#FFFFFF',
  },
}));
