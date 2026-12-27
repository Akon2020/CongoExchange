import { CheckCircleIcon, ListChecksIcon, ReceiptIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { LogoAccueil, Symbole, Vague } from '@/components/marque/Logo';

export function PanneauMarque() {
  const t = useTranslations('authentification.panneau');
  const statuts = useTranslations('statuts');
  return (
    <aside className="fond-nuit relative hidden min-h-dvh flex-col overflow-hidden p-12 text-white bureau:flex">
      <LogoAccueil className="relative w-fit" />
      <Symbole className="absolute -top-16 -right-40 size-130 opacity-20" />
      <div aria-hidden className="relative mt-16 ml-auto w-75 rotate-[-3deg] rounded-lg bg-white p-4 text-night-congo shadow-3">
        <p className="text-subtitle">{t('exempleTitre')}</p>
        <p className="text-caption text-night-congo/70">{t('exempleTotal')}</p>
        <p className="mt-3 flex items-center justify-between text-caption text-night-congo/70">
          Airtel Money
          <span className="inline-flex items-center gap-1.5 font-bold text-success-clair">
            <CheckCircleIcon className="size-3.5" weight="fill" />
            {statuts('termine')}
          </span>
        </p>
      </div>
      <div className="relative mt-auto mb-44 max-w-120">
        <p className="text-display">{t('titre')}</p>
        <p className="mt-4 max-w-110 text-body text-white/75">{t('texte')}</p>
        <ul className="mt-6 flex gap-5 text-label">
          <li className="flex items-center gap-2">
            <ReceiptIcon className="size-4.5 text-primary" weight="fill" aria-hidden />
            {t('frais')}
          </li>
          <li className="flex items-center gap-2">
            <ListChecksIcon className="size-4.5 text-primary" weight="fill" aria-hidden />
            {t('suivi')}
          </li>
        </ul>
      </div>
      <Vague className="absolute inset-x-0 bottom-0 h-25" />
    </aside>
  );
}
