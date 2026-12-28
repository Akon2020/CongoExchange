'use client';

import clsx from 'clsx';
import { EtiquetteStatut } from '@/components/ui/EtiquetteStatut';
import { Link } from '@/i18n/navigation';
import type { Operation } from '@/lib/api/services';
import { ICONES_OPERATION, lienOperation, useDateCourte, useDecrireOperation } from './textes';

export function IconeOperation({ type }: Pick<Operation, 'type'>) {
  const Icone = ICONES_OPERATION[type];
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-surface-2">
      <Icone className="size-5" aria-hidden />
    </span>
  );
}

export const classeMontant = ({ statut }: Pick<Operation, 'statut'>) =>
  clsx('whitespace-nowrap', statut === 'annule' && 'text-text-2 line-through');

export function LigneOperation({ operation }: { operation: Operation }) {
  const { titre, moyen, montant } = useDecrireOperation()(operation);
  const dater = useDateCourte();
  return (
    <li className="border-b border-divider last:border-b-0">
      <Link href={lienOperation(operation.reference)} className="flex min-h-16 items-center gap-3 py-2.5">
        <IconeOperation type={operation.type} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body-small font-semibold">{titre}</span>
          <span className="block text-caption font-normal text-text-3">
            {moyen} · <time dateTime={operation.dateCreation}>{dater(operation.dateCreation)}</time>
          </span>
        </span>
        <span className="flex flex-col items-end gap-1">
          <span className={clsx('text-body-small font-semibold', classeMontant(operation))}>{montant}</span>
          <EtiquetteStatut statut={operation.statut} />
        </span>
      </Link>
    </li>
  );
}
