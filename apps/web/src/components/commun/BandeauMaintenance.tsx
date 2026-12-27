'use client';

import { CalendarBlankIcon, WrenchIcon } from '@phosphor-icons/react/ssr';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useParametresPublics } from '@/hooks/useDonnees';
import { etatMaintenance } from '@/lib/maintenance';

/** Annonce une maintenance en cours ou prévue. Rien ne s'affiche en temps normal. */
export function BandeauMaintenance() {
  const { data } = useParametresPublics();
  // Les pages sont rendues d'avance : l'heure n'est lue que dans le navigateur, une fois l'API lue.
  return data ? <Annonce parametres={data} /> : null;
}

function Annonce({ parametres }: { parametres: Record<string, unknown> }) {
  const t = useTranslations('maintenance');
  const format = useFormatter();
  const etat = etatMaintenance(parametres, useNow({ updateInterval: 60_000 }));
  if (!etat) return null;

  const heure = { hour: '2-digit', minute: '2-digit' } as const;
  const Icone = etat.type === 'enCours' ? WrenchIcon : CalendarBlankIcon;
  let texte;
  if (etat.type === 'enCours') {
    texte = etat.message || t('enCours');
  } else if (etat.debut.toDateString() === etat.fin.toDateString()) {
    texte = t('prevue', {
      jour: format.dateTime(etat.debut, { weekday: 'long', day: 'numeric', month: 'long' }),
      debut: format.dateTime(etat.debut, heure),
      fin: format.dateTime(etat.fin, heure),
    });
  } else {
    const complet = { day: 'numeric', month: 'long', ...heure } as const;
    texte = t('prevueLongue', {
      debut: format.dateTime(etat.debut, complet),
      fin: format.dateTime(etat.fin, complet),
    });
  }
  return (
    <div role="status" className="bg-warning-soft">
      <div className="conteneur flex items-start gap-3 py-3 text-body-small">
        <Icone className="size-5 shrink-0 text-warning" weight="fill" aria-hidden />
        <p className="min-w-0 break-words">{texte}</p>
      </div>
    </div>
  );
}
