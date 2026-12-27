'use client';

import { QRCodeSVG } from 'qrcode.react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Bouton } from '@/components/ui/Bouton';
import { BoutonCopier } from '@/components/ui/BoutonCopier';
import { SaisieCode } from '@/components/ui/SaisieCode';
import { useMessageErreur } from '@/hooks/useErreurs';
import type { PreparationTotp } from '@/lib/api/services';

const parGroupes = (cle: string) => cle.replace(/(.{4})(?=.)/g, '$1 ');

function Etape({ numero, titre, children }: { numero: number; titre: string; children?: ReactNode }) {
  return (
    <li className="flex gap-3.5">
      <span
        aria-hidden
        className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-label text-text dark:text-primary"
      >
        {numero}
      </span>
      <div className="min-w-0 flex-1">
        <p className="pt-0.5 text-body font-semibold">{titre}</p>
        {children}
      </div>
    </li>
  );
}

interface Props {
  preparation: PreparationTotp;
  libelleEnvoi: string;
  surCode: (code: string) => Promise<unknown>;
  /** Présentation en une colonne, dans le cadre étroit de la connexion. */
  etroit?: boolean;
  annulation?: ReactNode;
}

/** QR code et clé à saisir à la main, puis premier code pour prouver que l'application est liée. */
export function LiaisonTotp({ preparation, libelleEnvoi, surCode, etroit = false, annulation }: Props) {
  const t = useTranslations('securite.liaison');
  const messageErreur = useMessageErreur();
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string>();
  const [envoi, setEnvoi] = useState(false);

  const verifier = async (evenement: FormEvent) => {
    evenement.preventDefault();
    setEnvoi(true);
    setErreur(undefined);
    try {
      await surCode(code);
    } catch (e) {
      setCode('');
      setErreur(messageErreur(e));
      setEnvoi(false);
    }
  };

  // Fond blanc dans les deux thèmes : les lecteurs reconnaissent mal un QR code clair sur fond sombre.
  const qr = (
    <div className="mx-auto w-fit rounded-lg border bg-white p-4">
      <QRCodeSVG value={preparation.adresse} size={184} level="M" title={t('qr')} role="img" />
    </div>
  );
  const cle = (
    <div className="mt-2 flex flex-wrap items-center gap-2.5">
      <p className="text-caption text-text-3">{t('cle')}</p>
      <code className="min-w-0 flex-1 basis-50 rounded-sm bg-surface-2 px-3 py-2 text-label break-words">
        {parGroupes(preparation.secret)}
      </code>
      <BoutonCopier texte={preparation.secret} />
    </div>
  );
  const saisie = (
    <SaisieCode libelle={t('saisir')} valeur={code} surChangement={setCode} erreur={erreur} />
  );
  const envoyer = (
    <Bouton type="submit" chargement={envoi} disabled={code.length < 6}>
      {libelleEnvoi}
    </Bouton>
  );

  if (etroit) {
    return (
      <form onSubmit={(e) => void verifier(e)} className="flex flex-col gap-5">
        {qr}
        {cle}
        {saisie}
        {envoyer}
      </form>
    );
  }
  return (
    <form onSubmit={(e) => void verifier(e)}>
      <div className="grid items-start gap-7 bureau:grid-cols-[auto_1fr]">
        {qr}
        <ol className="flex flex-col gap-6">
          <Etape numero={1} titre={t('ouvrir')}>
            <p className="text-body-small text-text-2">{t('ouvrirDetail')}</p>
          </Etape>
          <Etape numero={2} titre={t('scanner')}>
            {cle}
          </Etape>
          <Etape numero={3} titre={t('saisir')}>
            <div className="mt-3 max-w-95">{saisie}</div>
          </Etape>
        </ol>
      </div>
      <div className="mt-7 flex flex-col-reverse gap-2.5 tablette:flex-row tablette:justify-end">
        {annulation}
        {envoyer}
      </div>
    </form>
  );
}
