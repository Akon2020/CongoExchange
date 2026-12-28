'use client';

import { CalendarBlankIcon, UserIcon } from '@phosphor-icons/react/ssr';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import Image from 'next/image';
import { useState } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { PIECES, type FacePiece, type Piece } from '@/components/identite/textes';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Champ, ChampSelection } from '@/components/ui/Champ';
import { Drapeau } from '@/components/ui/Drapeau';
import { Progression, SqueletteLignes } from '@/components/ui/Etats';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { useCompte, useNomPays, useParametreNombre, usePays } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { api, lire } from '@/lib/api/navigateur';
import type { Compte, Pays } from '@/lib/api/services';
import { ChoixPiece } from './ChoixPiece';
import { DepotPhoto, type Photo } from './DepotPhoto';

const ETAPES = ['informations', 'documents', 'envoi'] as const;
type Etape = (typeof ETAPES)[number];
type Photos = Partial<Record<FacePiece, Photo>>;

export function DemandeIdentite() {
  const compte = useCompte();
  const pays = usePays();
  if (pays.error) return <ErreurChargement erreur={pays.error} surNouvelEssai={pays.refetch} />;
  // L'échec de la lecture du compte est déjà affiché dans le résumé du profil.
  if (compte.error) return null;
  if (!compte.data || !pays.data) return <SqueletteLignes />;
  return <Formulaire compte={compte.data} pays={pays.data} />;
}

function Formulaire({ compte, pays }: { compte: Compte; pays: Pays[] }) {
  const t = useTranslations('client.identite');
  const commun = useTranslations('commun');
  const messageErreur = useMessageErreur();
  const maintenant = useNow();
  const requetes = useQueryClient();
  const [etape, setEtape] = useState<Etape>('informations');
  const [codePays, setCodePays] = useState(compte.pays.codeIso2);
  const [dateNaissance, setDateNaissance] = useState('');
  const [piece, setPiece] = useState<Piece>('carteElecteur');
  const [photos, setPhotos] = useState<Photos>({});

  const faces: readonly FacePiece[] = PIECES[piece];
  const sontCompletes = faces.every((face) => photos[face]);
  const dateValide = !dateNaissance || new Date(dateNaissance) < maintenant;
  const rang = ETAPES.indexOf(etape);

  const demande = useMutation({
    mutationFn: () =>
      lire(
        api.client.POST('/v1/identite/demandes', {
          body: {
            typeDocument: piece,
            codePays,
            dateNaissance: dateNaissance || undefined,
            fichiers: Object.fromEntries(faces.map((face) => [face, photos[face]?.idFichier])),
          },
        }),
      ),
    onSuccess: (identite) => requetes.setQueryData(['identite'], identite),
  });
  const aller = (pas: 1 | -1) => {
    demande.reset();
    setEtape(ETAPES[rang + pas] ?? etape);
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(evenement) => {
        evenement.preventDefault();
        if (etape === 'envoi') demande.mutate();
        else aller(1);
      }}
    >
      <Progression
        etape={rang + 1}
        total={ETAPES.length}
        libelle={t('etape', { etape: rang + 1, total: ETAPES.length })}
        nomEtape={t(`etapes.${etape}`)}
      />
      {etape === 'informations' && (
        <>
          <Champ
            libelle={t('nom')}
            icone={UserIcon}
            value={`${compte.prenom} ${compte.nom}`}
            aide={t('nomAide')}
            disabled
          />
          <div className="grid gap-4 tablette:grid-cols-2">
            <ChoixPays pays={pays} valeur={codePays} surChoix={setCodePays} />
            <Champ
              type="date"
              libelle={t('dateNaissance')}
              icone={CalendarBlankIcon}
              value={dateNaissance}
              onChange={({ target }) => setDateNaissance(target.value)}
              aide={t('facultatif')}
              erreur={dateValide ? undefined : t('dateFuture')}
            />
          </div>
        </>
      )}
      {etape === 'documents' && (
        <>
          <ChoixPiece valeur={piece} surChoix={setPiece} />
          <fieldset>
            <legend className="mb-2 text-label text-text-2">{t('photos')}</legend>
            <div className="grid gap-3 tablette:grid-cols-3">
              {faces.map((face) => (
                <DepotPhoto
                  key={face}
                  face={face}
                  photo={photos[face]}
                  surPhoto={(photo) => setPhotos((avant) => ({ ...avant, [face]: photo }))}
                />
              ))}
            </div>
          </fieldset>
          <Consignes />
        </>
      )}
      {etape === 'envoi' && (
        <Recapitulatif
          compte={compte}
          pays={pays.find(({ codeIso2 }) => codeIso2 === codePays)}
          dateNaissance={dateNaissance}
          piece={piece}
          photos={photos}
        />
      )}
      {demande.error && <Bandeau ton="erreur">{messageErreur(demande.error)}</Bandeau>}
      <div className="flex justify-end gap-3">
        {rang > 0 && (
          <Bouton variante="contour" onClick={() => aller(-1)} disabled={demande.isPending}>
            {t('retour')}
          </Bouton>
        )}
        <Bouton
          type="submit"
          chargement={demande.isPending}
          disabled={!dateValide || (etape !== 'informations' && !sontCompletes)}
        >
          {etape === 'envoi' ? t('envoyer') : commun('continuer')}
        </Bouton>
      </div>
    </form>
  );
}

function ChoixPays({ pays, valeur, surChoix }: { pays: Pays[]; valeur: string; surChoix: (code: string) => void }) {
  const t = useTranslations('client.identite');
  const nomPays = useNomPays();
  return (
    <ChampSelection
      libelle={t('pays')}
      avant={<Drapeau code={valeur} />}
      value={valeur}
      onChange={({ target }) => surChoix(target.value)}
    >
      {pays.map((p) => (
        <option key={p.codeIso2} value={p.codeIso2}>
          {nomPays(p)}
        </option>
      ))}
    </ChampSelection>
  );
}

function Consignes() {
  const t = useTranslations('client.identite');
  const taille = useParametreNombre('fichiers.tailleMaxKycMo');
  const heures = useParametreNombre('kyc.delaiCibleHeures');
  return (
    <Bandeau>
      {t('consignes')} {taille && t('formats', { taille })} {heures && t('delai', { heures })}
    </Bandeau>
  );
}

interface PropsRecapitulatif {
  compte: Compte;
  pays?: Pays;
  dateNaissance: string;
  piece: Piece;
  photos: Photos;
}

function Recapitulatif({ compte, pays, dateNaissance, piece, photos }: PropsRecapitulatif) {
  const t = useTranslations('client.identite');
  const identite = useTranslations('identite');
  const format = useFormatter();
  const nomPays = useNomPays();
  return (
    <>
      <dl>
        <LigneDetail libelle={t('nom')}>
          {compte.prenom} {compte.nom}
        </LigneDetail>
        {pays && <LigneDetail libelle={t('pays')}>{nomPays(pays)}</LigneDetail>}
        {dateNaissance && (
          <LigneDetail libelle={t('dateNaissance')}>
            {/* Une date sans heure se lit en UTC, quel que soit le fuseau de l'appareil. */}
            {format.dateTime(new Date(dateNaissance), { dateStyle: 'long', timeZone: 'UTC' })}
          </LigneDetail>
        )}
        <LigneDetail libelle={t('typeDocument')}>{identite(`types.${piece}`)}</LigneDetail>
      </dl>
      <ul className="grid gap-3 tablette:grid-cols-3">
        {PIECES[piece].map((face) => (
          <li key={face}>
            <p className="mb-2 text-label text-text-2">{identite(`faces.${face}`)}</p>
            <div className="relative h-44 overflow-hidden rounded-md bg-surface-2">
              {photos[face] && (
                <Image
                  src={photos[face].adresse}
                  alt={identite(`faces.${face}`)}
                  fill
                  unoptimized
                  className="object-contain"
                />
              )}
            </div>
          </li>
        ))}
      </ul>
      <Bandeau>{t('relecture')}</Bandeau>
    </>
  );
}
