import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Champ } from '@/components/ui/Champ';
import { Feuille } from '@/components/ui/Feuille';
import { champRefuse } from '@/features/echanger/cotation';
import { servicesOperation, useActionOperation } from '@/features/echanger/requetes';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useEnLigne } from '@/services/reseau';
import { space } from '@/theme';
import { lirePrecision } from './etapes';
import { Preuve } from './Preuve';
import type { DetailOperation } from './requetes';

/** Message de l'équipe, et ce que le client peut encore fournir. */
export function Complement({ operation }: { operation: DetailOperation }) {
  const { t } = useTranslation();
  const enLigne = useEnLigne();
  const [ouverte, setOuverte] = useState(false);
  const { type, statut, paiement, txid, viaPortefeuille } = operation;
  const precision = lirePrecision(operation);
  const estAchat = type === 'achat';
  const estOuverte = statut === 'paiementDeclare' || statut === 'enVerification';
  const peutCompleter = estOuverte && (estAchat || (type === 'vente' && !viaPortefeuille));
  const estComplete = estAchat ? Boolean(paiement?.idTransaction && paiement.preuveEnvoyee) : Boolean(txid);
  const message = precision && (
    <Bandeau ton="attention" texte={`${t('operations.enCours.precision')}\n${precision}`} />
  );
  if (!peutCompleter || (estComplete && !precision)) return message;
  return (
    <>
      {message}
      <Bouton
        libelle={t(`operations.enCours.${estAchat ? 'completerAchat' : 'completerVente'}`)}
        variante={precision ? 'principal' : 'secondaire'}
        disabled={!enLigne}
        onPress={() => setOuverte(true)}
      />
      <Feuille
        ouverte={ouverte}
        surFermeture={() => setOuverte(false)}
        titre={t(`echange.paiement.${estAchat ? 'declarer' : 'completerEnvoi'}`)}
      >
        {ouverte && <Formulaire operation={operation} surFin={() => setOuverte(false)} />}
      </Feuille>
    </>
  );
}

function Formulaire({ operation, surFin }: { operation: DetailOperation; surFin: () => void }) {
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  const { type, reference, paiement, txid } = operation;
  const estVente = type === 'vente';
  const champ = estVente ? 'txid' : 'idTransaction';
  const [saisie, setSaisie] = useState((estVente ? txid : paiement?.idTransaction) ?? '');
  const declaration = useActionOperation(
    () => servicesOperation.declarer(reference, { [champ]: saisie.trim() || undefined }),
    surFin,
  );
  const estRefuse = champRefuse(declaration.error, champ);
  const invalide = t(estVente ? 'echange.envoiVente.txidInvalide' : 'echange.paiement.idTransactionInvalide');
  return (
    <View style={{ gap: space[3] }}>
      <Champ
        libelle={t(estVente ? 'echange.envoiVente.txid' : 'echange.paiement.idTransaction')}
        aide={estVente ? undefined : t('echange.paiement.idTransactionAide')}
        value={saisie}
        onChangeText={setSaisie}
        autoCapitalize={estVente ? 'none' : 'characters'}
        autoCorrect={false}
        autoComplete="off"
        maxLength={estVente ? 128 : 60}
        erreur={estRefuse ? invalide : undefined}
      />
      {!estVente && <Preuve operation={operation} />}
      {declaration.error && !estRefuse && <Bandeau ton="erreur" texte={messageErreur(declaration.error)} />}
      <Bouton
        libelle={t('echange.paiement.envoyer')}
        chargement={declaration.isPending}
        onPress={() => declaration.mutate()}
      />
    </View>
  );
}
