'use client';

import type { Icon } from '@phosphor-icons/react';
import {
  BellIcon,
  ChatTextIcon,
  DeviceMobileIcon,
  EnvelopeSimpleIcon,
  PaperPlaneTiltIcon,
} from '@phosphor-icons/react/ssr';
import { useMutation } from '@tanstack/react-query';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Symbole } from '@/components/marque/Logo';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Champ } from '@/components/ui/Champ';
import { Segments } from '@/components/ui/Controles';
import { useActualiserReglages, useModelesMessages } from '@/hooks/useConfiguration';
import { usePermissions, useProfilMembre } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useInsertion } from '@/hooks/useInsertion';
import { api, lire } from '@/lib/api/navigateur';
import type { ModeleMessage } from '@/lib/api/services';
import type { Annonce } from './annonces';
import { AttenteDonnees } from './EcranReglages';
import { variablesDe } from './reglages';
import { useOptions } from './textes';

const ICONES: Record<ModeleMessage['canal'], Icon> = {
  email: EnvelopeSimpleIcon,
  sms: ChatTextIcon,
  push: BellIcon,
  application: DeviceMobileIcon,
};

/** Domaine de chaque message connu. Un modèle ajouté plus tard s'affiche par son code. */
const DOMAINES = {
  codeVerification: 'securite',
  achatTermine: 'operations',
  paiementEnVerification: 'operations',
  codeRetrait: 'securite',
  identiteRefusee: 'verification',
  identiteValidee: 'verification',
  identiteDocumentDemande: 'verification',
  reinitialisationMotDePasse: 'securite',
  motDePasseModifie: 'securite',
  invitationEquipe: 'equipe',
} as const;
type CodeConnu = keyof typeof DOMAINES;

function useNommerModele() {
  const t = useTranslations('configuration.modeles');
  return ({ code, canal }: Pick<ModeleMessage, 'code' | 'canal'>) => {
    const connu = code in DOMAINES ? (code as CodeConnu) : null;
    return {
      nom: connu ? t(`codes.${connu}`) : code,
      canal: t(`canaux.${canal}`),
      detail: [t(`canaux.${canal}`), connu && t(`domaines.${DOMAINES[connu]}`)].filter(Boolean).join(' · '),
    };
  };
}

export function ModelesMessages() {
  const t = useTranslations('configuration.modeles');
  const modeles = useModelesMessages();
  const nommer = useNommerModele();
  const { langues } = useOptions();
  const [choix, setChoix] = useState<string | null>(null);
  const [langue, setLangue] = useState<ModeleMessage['langue']>('fr');
  if (!modeles.data) return <AttenteDonnees lectures={[modeles]} />;

  // Un même message existe par langue : la liste n'en montre qu'une ligne.
  const cle = ({ code, canal }: ModeleMessage) => `${code}.${canal}`;
  const uniques = [...new Map(modeles.data.map((modele) => [cle(modele), modele])).values()];
  const courant = choix ?? (uniques[0] && cle(uniques[0]));
  const versions = modeles.data.filter((modele) => cle(modele) === courant);
  const affiche = versions.find((modele) => modele.langue === langue) ?? versions[0];

  return (
    <div className="grid items-start gap-4 tablette:gap-5 bureau:grid-cols-[18.75rem_minmax(0,1fr)]">
      <Carte>
        <h2 className="mb-3 text-h3">{t('liste')}</h2>
        <ul>
          {uniques.map((modele) => {
            const { nom, detail } = nommer(modele);
            const Icone = ICONES[modele.canal];
            const actif = cle(modele) === courant;
            return (
              <li key={cle(modele)}>
                <button
                  type="button"
                  aria-pressed={actif}
                  onClick={() => setChoix(cle(modele))}
                  className={clsx(
                    'flex min-h-14 w-full items-center gap-3 rounded-sm px-3 text-left',
                    actif ? 'bg-primary-soft' : 'hover:bg-surface-2',
                  )}
                >
                  <span className="grid size-8.5 shrink-0 place-items-center rounded-sm bg-surface-2">
                    <Icone className="size-4.5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-body-small font-semibold">{nom}</span>
                    <span className="block text-caption font-medium text-text-2">{detail}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Carte>
      {affiche && (
        <Carte>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-h3">
              {nommer(affiche).nom} · {nommer(affiche).canal}
            </h2>
            {versions.length > 1 && (
              <Segments
                key={courant}
                libelle={t('langue')}
                name="langue"
                options={langues}
                valeurInitiale={affiche.langue}
                onChange={({ target }) => setLangue(target.value as ModeleMessage['langue'])}
              />
            )}
          </div>
          <EditeurModele key={affiche.idModeleMessage} modele={affiche} />
        </Carte>
      )}
    </div>
  );
}

function EditeurModele({ modele }: { modele: ModeleMessage }) {
  const t = useTranslations('configuration.modeles');
  const commun = useTranslations('commun');
  const messageErreur = useMessageErreur();
  const { agir } = usePermissions();
  const email = useProfilMembre().data?.email ?? '';
  const actualiser = useActualiserReglages();
  const [objet, setObjet] = useState(modele.objet ?? '');
  const [contenu, setContenu] = useState(modele.contenu);
  const [verifie, setVerifie] = useState(false);
  const [annonce, setAnnonce] = useState<Annonce>();
  const { zone, transformer } = useInsertion(setContenu);

  const params = { path: { idModeleMessage: modele.idModeleMessage } };
  const body = { objet: modele.objet === null ? null : objet.trim(), contenu: contenu.trim() };
  const enregistrement = useMutation({
    mutationFn: () => lire(api.equipe.PUT('/v1/configuration/modeles-messages/{idModeleMessage}', { params, body })),
    onSuccess: async () => {
      setAnnonce({ ton: 'succes', texte: commun('enregistre') });
      await actualiser();
    },
  });
  const essai = useMutation({
    mutationFn: () =>
      lire(api.equipe.POST('/v1/configuration/modeles-messages/{idModeleMessage}/essai', { params, body })),
    onSuccess: ({ emailEnvoye }) =>
      setAnnonce(
        emailEnvoye
          ? { ton: 'succes', texte: t('essaiEnvoye', { email }) }
          : { ton: 'attention', texte: t('essaiEchoue') },
      ),
  });

  const connues = modele.variables.map(({ nom }) => nom);
  const controler = (texte: string) => {
    if (texte.trim() === '') return t('requis');
    const inconnue = variablesDe(texte).find((nom) => !connues.includes(nom));
    return inconnue === undefined ? undefined : t('variableInconnue', { variable: `{{${inconnue}}}` });
  };
  const erreurObjet = modele.objet === null ? undefined : controler(objet);
  const erreurContenu = controler(contenu);
  const lancer = (action: typeof enregistrement | typeof essai) => {
    setVerifie(true);
    setAnnonce(undefined);
    enregistrement.reset();
    essai.reset();
    if (!erreurObjet && !erreurContenu) action.mutate();
  };
  const illustrer = (texte: string) =>
    modele.variables.reduce((resultat, { nom, exemple }) => resultat.replaceAll(`{{${nom}}}`, exemple), texte);
  const peutModifier = agir('croissance.modeles');
  const erreur = enregistrement.error ?? essai.error;

  return (
    <form
      noValidate
      className="flex flex-col gap-3.5"
      onSubmit={(evenement) => {
        evenement.preventDefault();
        lancer(enregistrement);
      }}
    >
      {erreur && <Bandeau ton="erreur">{messageErreur(erreur)}</Bandeau>}
      {annonce && <Bandeau ton={annonce.ton}>{annonce.texte}</Bandeau>}
      {modele.objet !== null && (
        <Champ
          libelle={t('objet')}
          value={objet}
          maxLength={200}
          disabled={!peutModifier}
          onChange={({ target }) => setObjet(target.value)}
          erreur={verifie ? erreurObjet : undefined}
        />
      )}
      <label className="flex flex-col gap-2 text-label text-text-2">
        {t('message')}
        <textarea
          ref={zone}
          rows={5}
          value={contenu}
          maxLength={5000}
          disabled={!peutModifier}
          aria-invalid={verifie && erreurContenu ? true : undefined}
          onChange={({ target }) => setContenu(target.value)}
          className={clsx(
            'block w-full resize-y rounded-md border bg-surface-2 px-4 py-3.5 text-body-small text-text outline-none',
            'focus:border-primary focus:bg-bg-elevated focus:ring-3 focus:ring-primary/25',
            verifie && erreurContenu ? 'border-danger' : 'border-transparent',
          )}
        />
      </label>
      {verifie && erreurContenu && (
        <p role="alert" className="text-caption text-danger">
          {erreurContenu}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-caption text-text-2">{t('variables')}</span>
        {connues.map((nom) => (
          <button
            key={nom}
            type="button"
            disabled={!peutModifier}
            aria-label={t('inserer', { variable: nom })}
            onClick={() => transformer(() => ({ texte: `{{${nom}}}` }))}
            className={clsx(
              'min-h-9 rounded-full bg-surface-2 px-3.5 text-label text-text-2 bureau:min-h-7',
              'enabled:hover:bg-surface-3',
            )}
          >
            {`{{${nom}}}`}
          </button>
        ))}
      </div>
      <div>
        <p className="mb-2 text-label text-text-2">{t('apercu')}</p>
        <div className="rounded-md bg-surface-2 p-4">
          <p className="mb-2 flex items-center gap-2 text-subtitle">
            <Symbole className="size-6.5" />
            {commun('marque')}
          </p>
          {modele.objet !== null && <p className="text-subtitle break-words">{illustrer(objet)}</p>}
          <p className="text-body-small break-words whitespace-pre-line text-text-2">{illustrer(contenu)}</p>
        </div>
      </div>
      {peutModifier && (
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {modele.canal !== 'email' && <p className="flex-1 text-caption text-text-2">{t('essaiIndisponible')}</p>}
          <Bouton
            variante="contour"
            taille="compact"
            disabled={modele.canal !== 'email'}
            chargement={essai.isPending}
            onClick={() => lancer(essai)}
          >
            <PaperPlaneTiltIcon className="size-4.5" weight="bold" aria-hidden />
            {t('essai')}
          </Bouton>
          <Bouton type="submit" taille="compact" chargement={enregistrement.isPending}>
            {commun('enregistrer')}
          </Bouton>
        </div>
      )}
    </form>
  );
}
