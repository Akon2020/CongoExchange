'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Bandeau } from '@/components/ui/Bandeau';
import { Carte } from '@/components/ui/Carte';
import { Bascule } from '@/components/ui/Controles';
import { SqueletteLignes } from '@/components/ui/Etats';
import { useMessageErreur } from '@/hooks/useErreurs';
import { api, lire } from '@/lib/api/navigateur';
import type { Preference } from '@/lib/api/services';

const CANAUX = ['parApplication', 'parEmail', 'parWhatsapp'] as const;
const CLE = ['preferences', 'equipe'];

export function PreferencesMembre() {
  const t = useTranslations('admin.profil');
  const messageErreur = useMessageErreur();
  const requetes = useQueryClient();
  const preferences = useQuery({
    queryKey: CLE,
    queryFn: () => lire(api.equipe.GET('/v1/equipe/moi/notifications')),
  });
  const modification = useMutation({
    mutationFn: (donnees: Preference[]) => lire(api.equipe.PUT('/v1/equipe/moi/notifications', { body: { donnees } })),
    onSuccess: (donnees) => requetes.setQueryData(CLE, donnees),
  });
  const donnees = modification.isPending ? modification.variables : preferences.data?.donnees;

  return (
    <Carte>
      <h2 className="mb-2 text-h3">{t('notifications')}</h2>
      {modification.error && <Bandeau ton="erreur">{messageErreur(modification.error)}</Bandeau>}
      {preferences.isPending && <SqueletteLignes nombre={3} />}
      {preferences.error && (
        <ErreurChargement erreur={preferences.error} surNouvelEssai={preferences.refetch} />
      )}
      {donnees && (
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-divider text-overline text-text-3">
              <td />
              {CANAUX.map((canal) => (
                <th key={canal} scope="col" className="w-18 py-2 text-center tracking-normal">
                  {t(`canaux.${canal}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {donnees.map((preference) => {
              const type = t(`types.${preference.code}`);
              return (
                <tr key={preference.code} className="border-b border-divider last:border-b-0">
                  <th scope="row" className="py-4 pr-2 text-body-small font-semibold">
                    {type}
                  </th>
                  {CANAUX.map((canal) => (
                    <td key={canal} className="text-center align-middle">
                      <Bascule
                        aria-label={t('canalType', { type, canal: t(`canaux.${canal}`) })}
                        checked={preference[canal]}
                        disabled={modification.isPending}
                        onChange={({ target }) =>
                          modification.mutate(
                            donnees.map((autre) =>
                              autre.code === preference.code ? { ...autre, [canal]: target.checked } : autre,
                            ),
                          )
                        }
                      />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Carte>
  );
}
