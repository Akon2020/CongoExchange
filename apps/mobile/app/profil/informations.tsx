import { useTranslation } from 'react-i18next';
import { ErreurChargement, SqueletteLignes } from '@/components/metier/Chargement';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Bandeau } from '@/components/ui/Bandeau';
import { Carte, LigneInformation, PastilleIcone } from '@/components/ui/Carte';
import { Texte } from '@/components/ui/Texte';
import {
  CalendarBlankIcon,
  EnvelopeSimpleIcon,
  GlobeHemisphereWestIcon,
  PhoneIcon,
  UserIcon,
} from '@/components/ui/icones';
import { useCompte } from '@/features/compte/useCompte';
import { usePreferences } from '@/services/preferences';
import { space } from '@/theme';
import { formaterDate } from '@/utils/format';

export default function EcranInformations() {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const { data, error, isPending, refetch } = useCompte();
  return (
    <EcranEmpile titre={t('profil.informations.titre')}>
      {isPending && <SqueletteLignes nombre={5} />}
      {!data && error && <ErreurChargement erreur={error} surNouvelEssai={refetch} />}
      {data && (
        <>
          <Carte style={{ paddingVertical: space[0] }}>
            <LigneInformation
              visuel={<PastilleIcone icone={UserIcon} />}
              libelle={t('profil.informations.nom')}
              valeur={`${data.prenom} ${data.nom}`}
            />
            <LigneInformation
              visuel={<PastilleIcone icone={EnvelopeSimpleIcon} />}
              libelle={t('authentification.email')}
              valeur={data.email}
              fin={
                <Texte variante="caption" couleur="text3">
                  {t('profil.informations.nonModifiable')}
                </Texte>
              }
            />
            <LigneInformation
              visuel={<PastilleIcone icone={PhoneIcon} />}
              libelle={t('profil.informations.telephone')}
              valeur={data.telephone ?? t('profil.informations.nonRenseigne')}
            />
            <LigneInformation
              visuel={<PastilleIcone icone={GlobeHemisphereWestIcon} />}
              libelle={t('profil.informations.pays')}
              valeur={data.pays.nom}
            />
            <LigneInformation
              derniere
              visuel={<PastilleIcone icone={CalendarBlankIcon} />}
              libelle={t('profil.informations.inscription')}
              valeur={formaterDate(new Date(data.dateInscription), langue)}
            />
          </Carte>
          <Bandeau texte={t('profil.informations.note')} />
        </>
      )}
    </EcranEmpile>
  );
}
