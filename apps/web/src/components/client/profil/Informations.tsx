'use client';

import { CalendarBlankIcon, EnvelopeSimpleIcon, GlobeHemisphereWestIcon, PhoneIcon, UserIcon } from '@phosphor-icons/react/ssr';
import { useFormatter, useTranslations } from 'next-intl';
import { Bandeau } from '@/components/ui/Bandeau';
import { Carte } from '@/components/ui/Carte';
import { Champ } from '@/components/ui/Champ';
import { SqueletteLignes } from '@/components/ui/Etats';
import { useCompte, useNomPays } from '@/hooks/useDonnees';

export function Informations() {
  const t = useTranslations('client.profil.informations');
  const inscription = useTranslations('authentification');
  const format = useFormatter();
  const nomPays = useNomPays();
  const { data, error } = useCompte();
  // L'échec est déjà affiché dans le résumé du profil.
  if (error) return null;
  return (
    <Carte>
      <h2 className="mb-5 text-h3">{t('titre')}</h2>
      {data ? (
        <>
          <div className="mb-5 grid gap-4 tablette:grid-cols-2">
            <Champ libelle={inscription('inscription.prenom')} icone={UserIcon} value={data.prenom} disabled />
            <Champ libelle={inscription('inscription.nom')} icone={UserIcon} value={data.nom} disabled />
            <Champ
              libelle={inscription('email')}
              icone={EnvelopeSimpleIcon}
              value={data.emailMasque}
              aide={t('emailVerifie')}
              disabled
            />
            <Champ libelle={t('telephone')} icone={PhoneIcon} value={data.telephone ?? t('nonRenseigne')} disabled />
            <Champ
              libelle={inscription('inscription.pays')}
              icone={GlobeHemisphereWestIcon}
              value={nomPays(data.pays)}
              disabled
            />
            <Champ
              libelle={t('dateInscription')}
              icone={CalendarBlankIcon}
              value={format.dateTime(new Date(data.dateInscription), { dateStyle: 'long' })}
              disabled
            />
          </div>
          <Bandeau ton="neutre">{t('note')}</Bandeau>
        </>
      ) : (
        <SqueletteLignes />
      )}
    </Carte>
  );
}
