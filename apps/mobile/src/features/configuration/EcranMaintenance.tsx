import { router } from 'expo-router';
import { Trans, useTranslation } from 'react-i18next';
import { EcranEtat } from '@/components/metier/EcranEtat';
import { Bouton } from '@/components/ui/Bouton';
import { Carte, LigneListe, PastilleIcone } from '@/components/ui/Carte';
import { Texte } from '@/components/ui/Texte';
import { EyeIcon, ShieldCheckIcon, WrenchIcon } from '@/components/ui/icones';
import { useRetourMateriel } from '@/hooks/useRetourMateriel';
import { usePreferences } from '@/services/preferences';
import { estMemeJour, formaterDateHeure, formaterHeure } from '@/utils/format';
import { BoutonAssistance } from './BoutonAssistance';

interface PropsEcranMaintenance {
  message: string;
  fin: Date | null;
  surConsultation: () => void;
}

/** Couvre l'application pendant une maintenance. Le compte reste consultable, sans opération possible. */
export function EcranMaintenance({ message, fin, surConsultation }: PropsEcranMaintenance) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  useRetourMateriel(surConsultation);

  const maintenant = new Date();
  const reprise = fin && (estMemeJour(maintenant, fin) ? formaterHeure : formaterDateHeure)(fin, langue);
  return (
    <EcranEtat
      icone={WrenchIcon}
      ton="marque"
      titre={t('maintenance.titre')}
      texte={
        <>
          {message || t('maintenance.texte')}{' '}
          {reprise ? (
            <Trans
              i18nKey={fin && estMemeJour(maintenant, fin) ? 'maintenance.repriseHeure' : 'maintenance.repriseDate'}
              values={{ reprise }}
              components={{ fort: <Texte style={{ fontFamily: 'Figtree_700Bold' }} /> }}
            />
          ) : (
            t('maintenance.suspendues')
          )}
        </>
      }
      carte={
        <Carte style={{ paddingVertical: 0 }}>
          <LigneListe
            visuel={<PastilleIcone icone={ShieldCheckIcon} ton="succes" />}
            titre={t('maintenance.fonds.titre')}
            detail={t('maintenance.fonds.texte')}
            derniere
          />
          <LigneListe
            visuel={<PastilleIcone icone={EyeIcon} />}
            titre={t('maintenance.consultation.titre')}
            detail={t('maintenance.consultation.texte')}
            derniere
          />
        </Carte>
      }
    >
      <Bouton
        libelle={t('maintenance.consulter')}
        onPress={() => {
          surConsultation();
          router.navigate('/portefeuille');
        }}
      />
      <BoutonAssistance />
    </EcranEtat>
  );
}
