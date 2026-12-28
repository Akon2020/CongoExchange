'use client';

import { CheckCircleIcon, MagnifyingGlassPlusIcon, XCircleIcon } from '@phosphor-icons/react/ssr';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import Image from 'next/image';
import { useState } from 'react';
import { AccesPermission } from '@/components/admin/AccesPermission';
import { EnTeteAdmin } from '@/components/admin/EnTeteAdmin';
import { LienRetour } from '@/components/admin/LienRetour';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { FormulaireMotif } from '@/components/configuration/EcranReglages';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { CaseACocher } from '@/components/ui/Controles';
import { Squelette, SqueletteLignes } from '@/components/ui/Etats';
import { Feuille } from '@/components/ui/Feuille';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { CLE_CLIENTS, cleVerification, useImageIdentite, useVerification } from '@/hooks/useClients';
import { useNomPays, usePermissions } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { Link } from '@/i18n/navigation';
import { api, lire } from '@/lib/api/navigateur';
import type { DecisionIdentite, FaceDocument, Verification } from '@/lib/api/services';

type Controles = DecisionIdentite['controles'];
type Refus = Exclude<DecisionIdentite['decision'], 'valider'>;

export function ExamenIdentite({ idVerification }: { idVerification: string }) {
  const t = useTranslations('admin.kyc');
  const { data, error, refetch } = useVerification(idVerification);
  const titre = data ? t('titreExamen', { nom: `${data.client.prenom} ${data.client.nom}` }) : t('examen');
  return (
    <>
      <EnTeteAdmin titre={titre} />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <AccesPermission permission="kyc.voir" modification="kyc.decider">
          <LienRetour href="/admin/clients/verifications">{t('retour')}</LienRetour>
          {data ? (
            <Examen verification={data} />
          ) : (
            <Carte>
              {error ? <ErreurChargement erreur={error} surNouvelEssai={refetch} /> : <SqueletteLignes nombre={6} />}
            </Carte>
          )}
        </AccesPermission>
      </main>
    </>
  );
}

function Examen({ verification }: { verification: Verification }) {
  const t = useTranslations('admin.kyc');
  const { agir } = usePermissions();
  const { idVerificationIdentite, faces, statut } = verification;
  const estTraitee = statut !== 'enAttente' && statut !== 'enCours';
  return (
    <>
      {estTraitee && <Resultat verification={verification} />}
      <Carte>
        <div className="grid gap-5 tablette:grid-cols-3">
          {faces.map((face) => (
            <ImagePiece key={face} idVerification={idVerificationIdentite} face={face} />
          ))}
        </div>
        <p className="mt-3 flex items-center gap-2.5 text-caption text-text-3">
          <MagnifyingGlassPlusIcon className="size-4.5 shrink-0" aria-hidden />
          {t('agrandir')}
        </p>
        <Decision verification={verification} estModifiable={!estTraitee && agir('kyc.decider')} />
      </Carte>
    </>
  );
}

const TONS_RESULTAT = { validee: 'succes', refusee: 'erreur', nouveauDocumentDemande: 'attention' } as const;

function Resultat({ verification: { statut, examinateur, dateDecision, motif } }: { verification: Verification }) {
  const t = useTranslations('admin.kyc');
  const format = useFormatter();
  if (statut === 'enAttente' || statut === 'enCours') return null;
  return (
    <Bandeau ton={TONS_RESULTAT[statut]}>
      <p className="font-semibold">{t(`resultats.${statut}`)}</p>
      {dateDecision && (
        <p className="text-text-2">
          {t('decision', {
            nom: examinateur ?? t('examinateurInconnu'),
            date: format.dateTime(new Date(dateDecision), { dateStyle: 'long', timeStyle: 'short' }),
          })}
        </p>
      )}
      {motif && <p className="break-words text-text-2">{t('motif', { motif })}</p>}
    </Bandeau>
  );
}

function ImagePiece({ idVerification, face }: { idVerification: string; face: FaceDocument }) {
  const t = useTranslations('admin.kyc');
  const faces = useTranslations('identite.faces');
  const [agrandie, setAgrandie] = useState(false);
  const { data: adresse, error, refetch } = useImageIdentite(idVerification, face);
  const nom = faces(face);
  return (
    <div>
      <p className="mb-2 text-label text-text-2">{nom}</p>
      {error ? (
        <div className="rounded-lg bg-surface-2">
          <ErreurChargement erreur={error} surNouvelEssai={refetch} />
        </div>
      ) : adresse ? (
        <button
          type="button"
          onClick={() => setAgrandie(true)}
          aria-label={t('agrandirImage', { nom })}
          className="relative block h-50 w-full cursor-zoom-in overflow-hidden rounded-lg bg-surface-2"
        >
          <Image src={adresse} alt="" fill unoptimized className="object-contain p-3" />
        </button>
      ) : (
        <Squelette className="h-50 rounded-lg" />
      )}
      <Feuille ouverte={agrandie} surFermeture={() => setAgrandie(false)} titre={nom} large>
        {agrandie && adresse && (
          <div className="relative h-[70dvh]">
            <Image src={adresse} alt={nom} fill unoptimized className="object-contain" />
          </div>
        )}
      </Feuille>
    </div>
  );
}

function Decision({ verification, estModifiable }: { verification: Verification; estModifiable: boolean }) {
  const t = useTranslations('admin.kyc');
  const identite = useTranslations('identite');
  const format = useFormatter();
  const nomPays = useNomPays();
  const messageErreur = useMessageErreur();
  const requetes = useQueryClient();
  const { idVerificationIdentite, client, nomDeclare, nomProfil, controlesAttendus } = verification;
  const [controles, setControles] = useState<Controles>(verification.controles ?? {});
  const [refus, setRefus] = useState<Refus | null>(null);

  const decision = useMutation({
    mutationFn: (choix: Pick<DecisionIdentite, 'decision' | 'motif'>) =>
      lire(
        api.equipe.POST('/v1/verifications-identite/{idVerificationIdentite}/decision', {
          params: { path: { idVerificationIdentite } },
          body: { ...choix, controles },
        }),
      ),
    onSuccess: (apres) => {
      setRefus(null);
      requetes.setQueryData(cleVerification(idVerificationIdentite), apres);
    },
    // Après un refus de l'API aussi : une autre personne a pu décider entre-temps.
    onSettled: () => requetes.invalidateQueries({ queryKey: CLE_CLIENTS }),
  });
  const ouvrir = (choix: Refus) => {
    decision.reset();
    setRefus(choix);
  };
  const erreur = decision.error ? messageErreur(decision.error) : undefined;
  const lignes = [
    [t('nomDeclare'), nomDeclare],
    ...(nomProfil === nomDeclare ? [] : [[t('nomProfil'), nomProfil]]),
    [t('colonnes.pays'), nomPays(verification.pays)],
    [t('typeDocument'), identite(`types.${verification.typeDocument}`)],
    ...(verification.dateNaissance
      ? [
          [
            t('dateNaissance'),
            format.dateTime(new Date(verification.dateNaissance), { dateStyle: 'long', timeZone: 'UTC' }),
          ],
        ]
      : []),
    [
      t('envoyeLe'),
      format.dateTime(new Date(verification.dateSoumission), {
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
      }),
    ],
  ] as [string, string][];

  return (
    <>
      <div className="mt-6 grid items-start gap-6 bureau:grid-cols-2">
        <div>
          <dl>
            {lignes.map(([libelle, valeur]) => (
              <LigneDetail key={libelle} libelle={libelle}>
                {valeur}
              </LigneDetail>
            ))}
          </dl>
          <Link
            href={`/admin/clients/utilisateurs/${client.idUtilisateur}`}
            className="flex min-h-12 w-fit items-center text-label text-primary-text"
          >
            {t('voirClient')}
          </Link>
        </div>
        <fieldset disabled={!estModifiable}>
          <legend className="text-h3">{t('controles')}</legend>
          {controlesAttendus.map((code) => (
            <CaseACocher
              key={code}
              ton="succes"
              checked={controles[code] ?? false}
              onChange={({ target }) => setControles((avant) => ({ ...avant, [code]: target.checked }))}
            >
              {identite(`controles.${code}`)}
            </CaseACocher>
          ))}
        </fieldset>
      </div>
      {estModifiable && (
        <div className="mt-6 flex flex-col gap-3">
          {erreur && !refus && <Bandeau ton="erreur">{erreur}</Bandeau>}
          <div className="flex flex-wrap justify-end gap-3">
            <Bouton variante="contour" taille="compact" onClick={() => ouvrir('demanderDocument')}>
              {t('actions.demanderDocument')}
            </Bouton>
            <Bouton variante="danger" taille="compact" onClick={() => ouvrir('refuser')}>
              <XCircleIcon className="size-5" weight="bold" aria-hidden />
              {t('actions.refuser')}
            </Bouton>
            <Bouton
              taille="compact"
              chargement={decision.isPending && !refus}
              disabled={!controlesAttendus.every((code) => controles[code])}
              onClick={() => decision.mutate({ decision: 'valider' })}
            >
              <CheckCircleIcon className="size-5" weight="bold" aria-hidden />
              {t('actions.valider')}
            </Bouton>
          </div>
        </div>
      )}
      <Feuille ouverte={refus !== null} surFermeture={() => setRefus(null)} titre={refus ? t(`actions.${refus}`) : ''}>
        {refus && (
          <FormulaireMotif
            action={t(`actions.${refus}`)}
            libelle={t('motifClient')}
            exemple={t('motifExemple')}
            danger={refus === 'refuser'}
            enCours={decision.isPending}
            erreur={erreur}
            surFermeture={() => setRefus(null)}
            surEnvoi={(motif) => decision.mutate({ decision: refus, motif })}
          >
            <p className="text-body-small text-text-2">{t('motifTexte')}</p>
          </FormulaireMotif>
        )}
      </Feuille>
    </>
  );
}
