import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Champ } from '@/components/ui/Champ';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { Texte } from '@/components/ui/Texte';
import { TexteMisEnForme } from '@/components/ui/TexteMisEnForme';
import { TimerIcon } from '@/components/ui/icones';
import { champRefuse, ecrireMontant } from '@/features/echanger/cotation';
import { servicesOperation, useActionOperation } from '@/features/echanger/requetes';
import { usePaysDuCompte } from '@/features/mobileMoney/requetes';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useMaintenant } from '@/hooks/useMaintenant';
import { usePreferences } from '@/services/preferences';
import { useEnLigne } from '@/services/reseau';
import { creerStyles, space, useTheme } from '@/theme';
import { formaterDuree, formaterNumero } from '@/utils/format';
import { Annulation } from './Annulation';
import { BoutonCopie } from './Lignes';
import { Preuve } from './Preuve';
import type { DetailOperation } from './requetes';

/** Numéro de l'ordre et temps qui reste, calculé sur l'heure d'expiration donnée par l'API. */
export function EnTeteOrdre({ operation: { reference, dateExpiration } }: { operation: DetailOperation }) {
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const maintenant = useMaintenant(1000);
  const secondes =
    dateExpiration && Math.max(0, Math.floor((new Date(dateExpiration).getTime() - maintenant) / 1000));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] }}>
      <Texte variante="label" couleur="text2">
        {t('operations.ordre', { reference })}
      </Texte>
      {typeof secondes === 'number' && (
        <View accessible accessibilityRole="timer" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <TimerIcon size={18} color={couleurs.warning} />
          <Texte variante="label" couleur="warning">
            {secondes > 0
              ? t('echange.paiement.restantes', { temps: formaterDuree(secondes) })
              : t('echange.paiement.delaiPasse')}
          </Texte>
        </View>
      )}
    </View>
  );
}

interface PropsPaiement {
  operation: DetailOperation;
  surDeclaration: () => void;
}

/** Où et combien payer, puis la référence du paiement. */
export function PaiementAchat({ operation, surDeclaration }: PropsPaiement) {
  const styles = useStyles();
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const enLigne = useEnLigne();
  const pays = usePaysDuCompte();
  const messageErreur = useMessageErreur();
  const [saisie, setSaisie] = useState('');
  const { reference, paiement, tiers, numeroMasque, montantTotal, codeDevise } = operation;
  const declaration = useActionOperation(
    () => servicesOperation.declarer(reference, { idTransaction: saisie.trim() || undefined }),
    surDeclaration,
  );
  if (!paiement || !codeDevise) return null;

  const operateur = tiers ?? '';
  const numero = pays ? formaterNumero(paiement.numeroMarchand, pays.indicatifTelephonique) : paiement.numeroMarchand;
  const montant = ecrireMontant(montantTotal, codeDevise, langue);
  const couleur = pays?.operateurs.find(({ nom }) => nom === tiers)?.couleurMarque ?? null;
  // Une fonction de remplacement : un `$` du texte n'a alors aucun sens particulier.
  const consignes =
    paiement.instructions
      ?.replace(/\{\{montant\}\}/g, () => montant)
      .replace(/\{\{numero_marchand\}\}/g, () => numero) ??
    (['ouvrir', 'choisir', 'saisir', 'valider'] as const)
      .map((etape, i) => `${i + 1}. ${t(`echange.paiement.etapes.${etape}`, { operateur })}`)
      .join('\n');
  const estRefuse = champRefuse(declaration.error, 'idTransaction');

  return (
    <EcranEmpile
      titre={t('echange.paiement.titre')}
      fermeture
      pied={
        <>
          <Bouton
            libelle={t(saisie.trim() ? 'echange.paiement.envoyerReference' : 'echange.paiement.jaiPaye')}
            chargement={declaration.isPending}
            disabled={!enLigne}
            onPress={() => declaration.mutate()}
          />
          <Annulation operation={operation} />
        </>
      }
    >
      <EnTeteOrdre operation={operation} />
      <Carte style={{ gap: space[3] }}>
        <View style={styles.ligne}>
          <PastilleOperateur nom={operateur} couleur={couleur} taille={44} />
          <View accessible style={styles.textes}>
            <Texte variante="label" couleur="text2">
              {t('echange.paiement.envoyezExactement')}
            </Texte>
            <Texte variante="h1">{montant}</Texte>
          </View>
        </View>
        <View style={styles.separateur} />
        <View style={styles.ligne}>
          <View accessible style={styles.textes}>
            <Texte variante="label" couleur="text2">
              {t('echange.paiement.numeroMarchand', { operateur })}
            </Texte>
            <Texte variante="h3">{numero}</Texte>
            <Texte variante="caption" couleur="text2">
              {t('echange.paiement.beneficiaire', { titulaire: paiement.titulaire })}
            </Texte>
          </View>
          <BoutonCopie valeur={paiement.numeroMarchand} libelle={t('echange.paiement.copierNumero')} avecTexte />
        </View>
        <View style={styles.ligne}>
          <View accessible style={styles.textes}>
            <Texte variante="label" couleur="text2">
              {t('echange.paiement.reference')}
            </Texte>
            <Texte variante="subtitle">{reference}</Texte>
          </View>
          <BoutonCopie valeur={reference} libelle={t('echange.paiement.copierReference')} avecTexte />
        </View>
      </Carte>
      <TexteMisEnForme texte={consignes} />
      {numeroMasque && (
        <Bandeau ton="attention" texte={t('echange.paiement.memeNumero', { numero: numeroMasque })} />
      )}
      <Champ
        libelle={t('echange.paiement.idTransaction')}
        aide={t('echange.paiement.idTransactionAide')}
        value={saisie}
        onChangeText={setSaisie}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={60}
        erreur={estRefuse ? t('echange.paiement.idTransactionInvalide') : undefined}
      />
      <Preuve operation={operation} />
      {declaration.error && !estRefuse && <Bandeau ton="erreur" texte={messageErreur(declaration.error)} />}
    </EcranEmpile>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  ligne: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  textes: { flex: 1 },
  separateur: { height: 1, backgroundColor: couleurs.divider },
}));
