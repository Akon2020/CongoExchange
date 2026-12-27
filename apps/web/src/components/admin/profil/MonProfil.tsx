'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { GlobeHemisphereWestIcon, PaletteIcon, PhoneIcon, ShieldCheckIcon, UserIcon } from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { DateMotDePasse } from '@/components/securite/DateMotDePasse';
import { ListeSessions } from '@/components/securite/ListeSessions';
import { ModificationMotDePasse } from '@/components/securite/ModificationMotDePasse';
import { RegenerationCodes } from '@/components/securite/RegenerationCodes';
import { Avatar } from '@/components/ui/Avatar';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, LienBouton } from '@/components/ui/Bouton';
import { Carte, LigneListe } from '@/components/ui/Carte';
import { Champ, ChampSelection } from '@/components/ui/Champ';
import { SqueletteLignes } from '@/components/ui/Etats';
import { Etiquette } from '@/components/ui/Etiquette';
import { useDeconnexion } from '@/hooks/useDeconnexion';
import { useProfilMembre, useSecuriteMembre } from '@/hooks/useDonnees';
import { cle, useMessageChamp, useMessageErreur } from '@/hooks/useErreurs';
import { usePathname, useRouter } from '@/i18n/navigation';
import { api, lire } from '@/lib/api/navigateur';
import type { ProfilMembre } from '@/lib/api/services';
import { THEMES_PROFIL } from '@/lib/themes';
import { PreferencesMembre } from './PreferencesMembre';

export function MonProfil() {
  const t = useTranslations('admin.profil');
  const profil = useProfilMembre();
  const { data } = profil;
  if (profil.error) return <ErreurChargement erreur={profil.error} surNouvelEssai={profil.refetch} />;
  if (!data) {
    return (
      <Carte>
        <SqueletteLignes nombre={6} />
      </Carte>
    );
  }
  return (
    <div className="flex flex-col gap-4 tablette:gap-5">
      <Resume profil={data} />
      <div className="grid items-start gap-4 tablette:gap-5 bureau:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4 tablette:gap-5">
          <Informations profil={data} />
          <PreferencesMembre />
        </div>
        <div className="flex min-w-0 flex-col gap-4 tablette:gap-5">
          <Securite />
          <ListeSessions espace="equipe" titre={t('sessions')} />
        </div>
      </div>
    </div>
  );
}

function Resume({ profil }: { profil: ProfilMembre }) {
  const t = useTranslations('admin.profil');
  const commun = useTranslations('commun');
  const messageErreur = useMessageErreur();
  const format = useFormatter();
  const deconnexion = useDeconnexion('equipe');
  const securite = useSecuriteMembre();
  const date = format.dateTime(new Date(profil.dateCreation), { month: 'long', year: 'numeric' });
  return (
    <>
      <Carte className="flex flex-wrap items-center gap-4">
        <Avatar nom={profil.nomComplet} taille="grand" />
        <div className="min-w-50 flex-1">
          <p className="text-h3">{profil.nomComplet}</p>
          <p className="text-body-small break-words text-text-2">
            {t('membreDepuis', { email: profil.email, date })}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Etiquette ton="primary">{profil.role.nom}</Etiquette>
            {securite.data?.dateActivationTotp && (
              <Etiquette ton="success" icone={ShieldCheckIcon}>
                {t('totpActive')}
              </Etiquette>
            )}
          </div>
        </div>
        <Bouton
          variante="danger"
          taille="compact"
          chargement={deconnexion.isPending}
          onClick={() => deconnexion.mutate()}
        >
          {commun('seDeconnecter')}
        </Bouton>
      </Carte>
      {deconnexion.error && <Bandeau ton="erreur">{messageErreur(deconnexion.error)}</Bandeau>}
    </>
  );
}

const schema = z.object({
  nomComplet: z
    .string()
    .trim()
    .min(1, cle('requis'))
    .max(120)
    .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u, cle('nom')),
  telephone: z
    .string()
    .trim()
    .regex(/^(\+[\d\s().-]{7,29})?$/, cle('telephone')),
  langue: z.enum(['fr', 'en']),
  theme: z.enum(['systeme', 'clair', 'sombre']),
});

function Informations({ profil }: { profil: ProfilMembre }) {
  const t = useTranslations('admin.profil');
  const equipe = useTranslations('admin.equipe');
  const commun = useTranslations('commun');
  const messageErreur = useMessageErreur();
  const messageChamp = useMessageChamp();
  const requetes = useQueryClient();
  const { setTheme } = useTheme();
  const routeur = useRouter();
  const chemin = usePathname();
  const [enregistre, setEnregistre] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      nomComplet: profil.nomComplet,
      telephone: profil.telephone ?? '',
      langue: profil.langue === 'en' ? ('en' as const) : ('fr' as const),
      theme: profil.theme,
    },
  });

  const envoyer = handleSubmit(async (valeurs) => {
    setEnregistre(false);
    try {
      const body = { ...valeurs, telephone: valeurs.telephone || null };
      requetes.setQueryData(['moi'], await lire(api.equipe.PATCH('/v1/equipe/moi', { body })));
      reset(valeurs);
      setEnregistre(true);
      setTheme(THEMES_PROFIL[valeurs.theme]);
      if (valeurs.langue !== profil.langue) routeur.replace(chemin, { locale: valeurs.langue });
    } catch (erreur) {
      setError('root', { message: messageErreur(erreur) });
    }
  });

  return (
    <Carte>
      <h2 className="mb-4 text-h3">{t('informations')}</h2>
      <form onSubmit={(e) => void envoyer(e)} noValidate className="flex flex-col gap-4">
        {errors.root?.message && <Bandeau ton="erreur">{errors.root.message}</Bandeau>}
        {enregistre && !isDirty && <Bandeau ton="succes">{commun('enregistre')}</Bandeau>}
        <div className="grid gap-4 tablette:grid-cols-2">
          <Champ
            {...register('nomComplet')}
            libelle={equipe('nomComplet')}
            icone={UserIcon}
            autoComplete="name"
            erreur={messageChamp(errors.nomComplet)}
          />
          <Champ
            {...register('telephone')}
            type="tel"
            libelle={t('telephone')}
            icone={PhoneIcon}
            autoComplete="tel"
            placeholder="+243 812 345 678"
            erreur={messageChamp(errors.telephone)}
          />
          <ChampSelection {...register('langue')} libelle={t('langue')} icone={GlobeHemisphereWestIcon}>
            <option value="fr">{t('langues.fr')}</option>
            <option value="en">{t('langues.en')}</option>
          </ChampSelection>
          <ChampSelection {...register('theme')} libelle={t('theme')} icone={PaletteIcon}>
            <option value="systeme">{t('themes.systeme')}</option>
            <option value="clair">{t('themes.clair')}</option>
            <option value="sombre">{t('themes.sombre')}</option>
          </ChampSelection>
        </div>
        <p className="text-caption text-text-3">{t('note')}</p>
        <Bouton type="submit" chargement={isSubmitting} disabled={!isDirty} className="tablette:ml-auto">
          {commun('enregistrer')}
        </Bouton>
      </form>
    </Carte>
  );
}

function Securite() {
  const t = useTranslations('admin.profil');
  const commune = useTranslations('securite');
  const client = useTranslations('client.profil.securite');
  const format = useFormatter();
  const maintenant = useNow();
  const securite = useSecuriteMembre();
  const [modifie, setModifie] = useState(false);
  const { data } = securite;
  return (
    <Carte>
      <h2 className="mb-2 text-h3">{t('securite')}</h2>
      {modifie && <Bandeau ton="succes">{commune('motDePasseModifie')}</Bandeau>}
      {securite.isPending && <SqueletteLignes nombre={3} />}
      {securite.error && <ErreurChargement erreur={securite.error} surNouvelEssai={securite.refetch} />}
      {data && (
        <ul>
          <LigneListe
            titre={commune('motDePasse')}
            detail={<DateMotDePasse date={data.dateModificationMotDePasse} />}
            fin={<ModificationMotDePasse espace="equipe" surSucces={() => setModifie(true)} />}
          />
          <LigneListe
            titre={client('application')}
            detail={
              data.dateActivationTotp &&
              t('activeDepuis', { quand: format.relativeTime(new Date(data.dateActivationTotp), maintenant) })
            }
            fin={
              <LienBouton href="/admin/profil/application" variante="secondaire" taille="compact">
                {t('remplacer')}
              </LienBouton>
            }
          />
          <LigneListe
            titre={client('codesSecours')}
            detail={client('codesRestants', {
              restants: data.codesSecoursRestants,
              total: data.codesSecoursTotal,
            })}
            fin={<RegenerationCodes espace="equipe" />}
          />
        </ul>
      )}
    </Carte>
  );
}
