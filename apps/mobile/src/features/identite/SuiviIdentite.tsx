import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { EcranEtat } from '@/components/metier/EcranEtat';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { SuiviEtapes } from '@/components/ui/Etats';
import { SealCheckIcon, ShieldCheckIcon, WarningCircleIcon, XCircleIcon } from '@/components/ui/icones';
import { BoutonAssistance } from '@/features/configuration/BoutonAssistance';
import { useParametreNombre } from '@/features/configuration/useParametres';
import { usePreferences } from '@/services/preferences';
import { formaterDate } from '@/utils/format';
import type { Identite } from './textes';

function RetourProfil() {
  const { t } = useTranslation();
  return (
    <Bouton
      libelle={t('profil.identite.retourProfil')}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/profil'))}
    />
  );
}

export function DocumentsEnvoyes() {
  const { t } = useTranslation();
  const heures = useParametreNombre('kyc.delaiCibleHeures');
  return (
    <EcranEtat
      icone={ShieldCheckIcon}
      ton="information"
      titre={t('profil.identite.envoyes.titre')}
      texte={[
        t('profil.identite.envoyes.texte'),
        heures && t('profil.identite.envoyes.delai', { heures }),
        t('profil.identite.envoyes.suite'),
      ]
        .filter(Boolean)
        .join(' ')}
      carte={
        <Carte>
          <SuiviEtapes
            etapes={[
              { titre: t('profil.identite.envoyes.piece'), detail: t('profil.identite.envoyes.pieceRecue'), etat: 'faite' },
              { titre: t('profil.identite.envoyes.selfie'), detail: t('profil.identite.envoyes.selfieRecu'), etat: 'faite' },
              { titre: t('profil.identite.envoyes.verification'), detail: t('profil.identite.envoyes.enCours'), etat: 'enCours' },
              { titre: t('profil.identite.envoyes.fin'), etat: 'aVenir' },
            ]}
          />
        </Carte>
      }
    >
      <RetourProfil />
    </EcranEtat>
  );
}

export function IdentiteVerifiee({ demande }: Pick<Identite, 'demande'>) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const date = demande?.dateDecision;
  return (
    <EcranEtat
      icone={SealCheckIcon}
      ton="succes"
      titre={t('profil.verifie')}
      texte={
        date
          ? t('profil.identite.verifiee.texteDate', { date: formaterDate(new Date(date), langue) })
          : t('profil.identite.verifiee.texte')
      }
    >
      <RetourProfil />
    </EcranEtat>
  );
}

interface PropsRenvoi {
  etat: 'refusee' | 'documentDemande';
  motif?: string | null;
  surRenvoi: () => void;
}

export function DocumentsARenvoyer({ etat, motif, surRenvoi }: PropsRenvoi) {
  const { t } = useTranslation();
  const estRefusee = etat === 'refusee';
  return (
    <EcranEtat
      icone={estRefusee ? XCircleIcon : WarningCircleIcon}
      ton={estRefusee ? 'danger' : 'attention'}
      titre={t(`profil.identite.renvoi.${etat}`)}
      texte={[motif && t('profil.identite.renvoi.motif', { motif }), t('profil.identite.renvoi.texte')]
        .filter(Boolean)
        .join('\n')}
    >
      <Bouton libelle={t('profil.identite.renvoi.action')} onPress={surRenvoi} />
      <BoutonAssistance variante="contour" />
    </EcranEtat>
  );
}
