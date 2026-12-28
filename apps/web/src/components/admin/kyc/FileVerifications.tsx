'use client';

import { CheckIcon } from '@phosphor-icons/react/ssr';
import { useNow, useTranslations } from 'next-intl';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { SuiteListe } from '@/components/commun/SuiteListe';
import { Avatar } from '@/components/ui/Avatar';
import { LienBouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { EtatVide, Squelette, SqueletteLignes } from '@/components/ui/Etats';
import { Etiquette } from '@/components/ui/Etiquette';
import { useResumeVerifications, useVerifications } from '@/hooks/useClients';
import { useNomPays } from '@/hooks/useDonnees';
import { Link } from '@/i18n/navigation';
import type { LigneVerification } from '@/lib/api/services';
import { minutesDepuis, tonAttente } from './attente';

export const lienVerification = (idVerification: string) => `/admin/clients/verifications/${idVerification}`;

/** Durée en minutes sous une heure, en heures au-delà. */
export function useDuree() {
  const t = useTranslations('admin.kyc');
  return (minutes: number) =>
    minutes < 60 ? t('minutes', { nombre: minutes }) : t('heures', { nombre: Math.floor(minutes / 60) });
}

export function FileVerifications() {
  const t = useTranslations('admin.kyc');
  const resume = useResumeVerifications();
  const file = useVerifications({ etat: 'aTraiter' });
  const demandes = file.data?.pages.flatMap(({ donnees }) => donnees);
  return (
    <>
      <Chiffres />
      <Carte>
        <h2 className="mb-2 text-h3">{t('aTraiter')}</h2>
        {file.isPending && <SqueletteLignes />}
        {file.error && <ErreurChargement erreur={file.error} surNouvelEssai={file.refetch} />}
        {demandes?.length === 0 && <EtatVide icone={CheckIcon} titre={t('vide')} texte={t('videTexte')} />}
        {demandes && demandes.length > 0 && (
          <Tableau demandes={demandes} delaiCibleHeures={resume.data?.delaiCibleHeures} />
        )}
        <SuiteListe liste={file} />
      </Carte>
    </>
  );
}

function Chiffres() {
  const t = useTranslations('admin.kyc');
  const formaterDuree = useDuree();
  const { data, error, refetch } = useResumeVerifications();
  if (error) {
    return (
      <Carte>
        <ErreurChargement erreur={error} surNouvelEssai={refetch} />
      </Carte>
    );
  }
  const chiffres = [
    { libelle: t('enAttente'), valeur: data?.enAttente },
    {
      libelle: t('delaiMoyen'),
      valeur: data && (data.delaiMoyenMinutes === null ? t('aucunDelai') : formaterDuree(data.delaiMoyenMinutes)),
      detail: data && t('objectif', { heures: data.delaiCibleHeures }),
    },
    { libelle: t('validees'), valeur: data?.valideesAujourdhui },
    { libelle: t('refusees'), valeur: data?.refuseesAujourdhui },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 tablette:gap-5 bureau:grid-cols-4">
      {chiffres.map(({ libelle, valeur, detail }) => (
        <div
          key={libelle}
          className="flex flex-col rounded-lg bg-surface p-4 shadow-1 tablette:p-6 dark:border dark:shadow-none"
        >
          <dt className="text-label text-text-2">{libelle}</dt>
          <dd className="mt-1 text-h1">{valeur ?? <Squelette className="my-2 h-6 w-14" />}</dd>
          {detail && <dd className="mt-1 text-caption text-text-2">{detail}</dd>}
        </div>
      ))}
    </dl>
  );
}

interface PropsTableau {
  demandes: LigneVerification[];
  delaiCibleHeures?: number;
}

function Tableau({ demandes, delaiCibleHeures }: PropsTableau) {
  const t = useTranslations('admin.kyc');
  const types = useTranslations('identite.types');
  const nomPays = useNomPays();
  const formaterDuree = useDuree();
  const maintenant = useNow();
  const attente = ({ dateSoumission }: LigneVerification) => {
    const minutes = minutesDepuis(dateSoumission, maintenant);
    const ton = delaiCibleHeures === undefined ? 'neutral' : tonAttente(minutes, delaiCibleHeures);
    return (
      <Etiquette ton={ton}>
        <span className="sr-only">{t('colonnes.attente')}</span>
        {formaterDuree(minutes)}
      </Etiquette>
    );
  };
  const nommer = ({ client }: LigneVerification) => `${client.prenom} ${client.nom}`;

  return (
    <>
      <ul className="tablette:hidden">
        {demandes.map((demande) => (
          <li key={demande.idVerificationIdentite} className="border-b border-divider last:border-b-0">
            <Link
              href={lienVerification(demande.idVerificationIdentite)}
              className="flex min-h-16 items-center gap-3 py-2.5"
            >
              <Avatar nom={nommer(demande)} neutre />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body-small font-semibold">{nommer(demande)}</span>
                <span className="block text-caption font-normal text-text-3">{types(demande.typeDocument)}</span>
              </span>
              {attente(demande)}
            </Link>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left text-body-small tablette:table">
        <thead>
          <tr className="border-b border-divider text-overline text-text-3 uppercase">
            <th className="py-2.5 pr-4">{t('colonnes.client')}</th>
            <th className="py-2.5 pr-4">{t('colonnes.document')}</th>
            <th className="py-2.5 pr-4">{t('colonnes.pays')}</th>
            <th className="py-2.5 pr-4">{t('colonnes.attente')}</th>
            <th className="w-44">
              <span className="sr-only">{t('colonnes.actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {demandes.map((demande) => (
            <tr key={demande.idVerificationIdentite} className="border-b border-divider last:border-b-0">
              <td className="py-3 pr-4">
                <span className="flex items-center gap-3 font-semibold">
                  <Avatar nom={nommer(demande)} taille="petit" neutre />
                  {nommer(demande)}
                </span>
              </td>
              <td className="py-3 pr-4">{types(demande.typeDocument)}</td>
              <td className="py-3 pr-4">{nomPays(demande.pays)}</td>
              <td className="py-3 pr-4">{attente(demande)}</td>
              <td className="py-3">
                <LienBouton
                  href={lienVerification(demande.idVerificationIdentite)}
                  variante="secondaire"
                  taille="compact"
                  className="w-full"
                >
                  {t('examiner')}
                  <span className="sr-only">: {nommer(demande)}</span>
                </LienBouton>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
