import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { CheckIcon, CopyIcon } from '@/components/ui/icones';
import { useCopie } from '@/hooks/useCopie';
import { usePreferences } from '@/services/preferences';
import { useTheme } from '@/theme';
import { abregerAdresse, formaterDecimal, formaterMontant, formaterPrix, formaterQuantite } from '@/utils/montants';
import type { DetailOperation } from './requetes';
import { estReussie, estSansSuite } from './textes';

interface Ligne {
  libelle: string;
  valeur: string | null | false;
  fort?: boolean;
  fin?: ReactNode;
}

/** Montants, frais et informations du réseau. Une valeur inconnue n'a pas de ligne. */
export function Lignes({ operation }: { operation: DetailOperation }) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const { type, symbole, tiers, numeroMasque, codeDevise, montantFiat, cible, uniteFrais, estRecu } = operation;
  const { reseau, adresse, txid, confirmations, confirmationsRequises } = operation;
  const quantite = (montant: string, unite: string) => `${formaterQuantite(montant, langue)}\u00a0${unite}`;
  const fiat = (montant: string | null) => codeDevise && montant && formaterMontant(montant, codeDevise, langue);
  const attendPaiement = operation.statut === 'initie' || operation.statut === 'enAttentePaiement';
  const frais = {
    libelle: t('operations.detail.frais', {
      pourcentage: `${formaterDecimal(operation.pourcentageFrais, langue)}\u00a0%`,
    }),
    valeur:
      uniteFrais === codeDevise ? fiat(operation.montantFrais) : quantite(operation.montantFrais, uniteFrais),
  };

  function montants(): Ligne[] {
    if (type === 'achat') {
      const total = estSansSuite(operation) ? 'totalPrevu' : attendPaiement ? 'totalAPayer' : 'totalPaye';
      return [
        { libelle: t('operations.detail.moyenPaiement'), valeur: [tiers, numeroMasque].filter(Boolean).join(' · ') },
        { libelle: t('operations.detail.quantite'), valeur: quantite(operation.montantCrypto, symbole) },
        { libelle: t('operations.detail.montant'), valeur: fiat(montantFiat) },
        frais,
        { libelle: t(`operations.detail.${total}`), valeur: fiat(operation.montantTotal), fort: true },
      ];
    }
    if (type === 'vente') {
      return [
        { libelle: t('operations.detail.vendu'), valeur: quantite(operation.montantCrypto, symbole) },
        frais,
        {
          libelle: t(`operations.detail.${estReussie(operation) ? 'recu' : 'aRecevoir'}`),
          valeur: fiat(montantFiat),
          fort: true,
        },
        { libelle: t('operations.detail.moyenPaiement'), valeur: [tiers, numeroMasque].filter(Boolean).join(' · ') },
      ];
    }
    return [
      { libelle: t(`operations.detail.${estRecu ? 'expediteur' : 'destinataire'}`), valeur: [tiers, numeroMasque].filter(Boolean).join(' · ') },
      { libelle: t('operations.detail.message'), valeur: operation.message },
      {
        libelle: t(`operations.detail.${cible ? 'converti' : 'montant'}`),
        valeur: quantite(operation.montantCrypto, symbole),
      },
      // Les frais d'un envoi sont payés par l'expéditeur : ils ne regardent pas celui qui reçoit.
      ...(estRecu ? [] : [frais]),
      {
        libelle: t(`operations.detail.${estReussie(operation) ? 'recu' : 'aRecevoir'}`),
        valeur: type === 'retrait' && quantite(operation.montantRecu, operation.uniteRecue),
        fort: true,
      },
    ];
  }

  const lignes: Ligne[] = [
    ...montants(),
    {
      libelle: t('operations.detail.cours'),
      valeur:
        operation.coursApplique && `1 ${symbole} = ${formaterPrix(operation.coursApplique, langue)}\u00a0USD`,
    },
    {
      libelle: t('operations.detail.taux'),
      valeur: cible && operation.tauxConversion && `1 ${symbole} = ${quantite(operation.tauxConversion, cible.symbole)}`,
    },
    { libelle: t('operations.detail.reseau'), valeur: reseau && `${reseau.nom} · ${reseau.code}` },
    {
      libelle: t(`operations.detail.${type === 'depot' || type === 'vente' ? 'adresseDepot' : 'adresse'}`),
      valeur: adresse && abregerAdresse(adresse),
      fin: adresse && <BoutonCopie valeur={adresse} libelle={t('operations.copierAdresse')} />,
    },
    {
      libelle: t('operations.detail.hash'),
      valeur: txid && abregerAdresse(txid),
      fin: txid && <BoutonCopie valeur={txid} libelle={t('operations.copierTransaction')} />,
    },
    {
      libelle: t('operations.detail.confirmations'),
      valeur:
        confirmations !== null && confirmationsRequises !== null && `${confirmations} / ${confirmationsRequises}`,
    },
  ];
  const connues = lignes.filter((ligne): ligne is Ligne & { valeur: string } => Boolean(ligne.valeur));
  return connues.map((ligne, i) => (
    <LigneDetail key={ligne.libelle} {...ligne} derniere={i === connues.length - 1} />
  ));
}

interface PropsCopie {
  valeur: string;
  /** Nom lu par les lecteurs d'écran. */
  libelle: string;
  avecTexte?: boolean;
  /** « Copier » par défaut. */
  texte?: string;
}

/** Copie une valeur et le confirme par une coche. */
export function BoutonCopie({ valeur, libelle, avecTexte = false, texte }: PropsCopie) {
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const { copie, copier } = useCopie();
  const Signe = copie ? CheckIcon : CopyIcon;
  return (
    <Pression
      accessibilityLabel={copie ? t('commun.copie') : libelle}
      accessibilityLiveRegion="polite"
      hitSlop={14}
      onPress={() => copier(valeur)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
    >
      <Signe size={18} color={couleurs.primaryText} weight="bold" />
      {avecTexte && (
        <Texte variante="label" couleur="primaryText">
          {copie ? t('commun.copie') : (texte ?? t('commun.copier'))}
        </Texte>
      )}
    </Pression>
  );
}
