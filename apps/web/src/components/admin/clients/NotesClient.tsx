'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useDateCourte } from '@/components/client/operations/textes';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { SuiteListe } from '@/components/commun/SuiteListe';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { ZoneTexte } from '@/components/ui/Champ';
import { SqueletteLignes } from '@/components/ui/Etats';
import { CLE_CLIENTS, useNotesClient } from '@/hooks/useClients';
import { usePermissions } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { api, lire } from '@/lib/api/navigateur';

export function NotesClient({ idUtilisateur }: { idUtilisateur: string }) {
  const t = useTranslations('admin.clients.notes');
  const dater = useDateCourte();
  const { agir } = usePermissions();
  const liste = useNotesClient(idUtilisateur);
  const notes = liste.data?.pages.flatMap(({ donnees }) => donnees);
  return (
    <Carte>
      <h2 className="mb-3 text-h3">{t('titre')}</h2>
      {liste.isPending && <SqueletteLignes nombre={2} />}
      {liste.error && <ErreurChargement erreur={liste.error} surNouvelEssai={liste.refetch} />}
      {notes?.length === 0 && <p className="text-body-small text-text-2">{t('vide')}</p>}
      {notes && notes.length > 0 && (
        <ul className="flex flex-col gap-3">
          {notes.map(({ idNoteInterne, auteur, contenu, dateCreation }) => (
            <li key={idNoteInterne} className="rounded-md bg-surface-2 px-4 py-3 text-body-small">
              <p className="font-semibold">
                {auteur} · <time dateTime={dateCreation}>{dater(dateCreation)}</time>
              </p>
              <p className="break-words whitespace-pre-line text-text-2">{contenu}</p>
            </li>
          ))}
        </ul>
      )}
      <SuiteListe liste={liste} />
      {agir('clients.voir') && <NouvelleNote idUtilisateur={idUtilisateur} />}
    </Carte>
  );
}

function NouvelleNote({ idUtilisateur }: { idUtilisateur: string }) {
  const t = useTranslations('admin.clients.notes');
  const messageErreur = useMessageErreur();
  const requetes = useQueryClient();
  const [contenu, setContenu] = useState('');
  const ajout = useMutation({
    mutationFn: () =>
      lire(
        api.equipe.POST('/v1/clients/{idUtilisateur}/notes', {
          params: { path: { idUtilisateur } },
          body: { contenu: contenu.trim() },
        }),
      ),
    onSuccess: () => {
      setContenu('');
      return requetes.invalidateQueries({ queryKey: [...CLE_CLIENTS, 'notes', idUtilisateur] });
    },
  });
  return (
    <form
      className="mt-4 flex flex-col gap-3"
      onSubmit={(evenement) => {
        evenement.preventDefault();
        ajout.mutate();
      }}
    >
      {ajout.error && <Bandeau ton="erreur">{messageErreur(ajout.error)}</Bandeau>}
      <ZoneTexte
        libelle={t('ajouter')}
        aide={t('aide')}
        value={contenu}
        maxLength={2000}
        onChange={({ target }) => setContenu(target.value)}
      />
      {contenu.trim() && (
        <Bouton type="submit" variante="secondaire" taille="compact" chargement={ajout.isPending}>
          {t('enregistrer')}
        </Bouton>
      )}
    </form>
  );
}
