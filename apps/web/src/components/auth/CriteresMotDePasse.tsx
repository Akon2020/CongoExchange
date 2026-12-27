import { CheckCircleIcon, CircleIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { evaluerMotDePasse, type Critere, type RegleMotDePasse } from '@/lib/motDePasse';

const CRITERES: Critere[] = ['longueur', 'casse', 'chiffre', 'special'];

export function CriteresMotDePasse({ valeur, regle }: { valeur: string; regle: RegleMotDePasse }) {
  const t = useTranslations('motDePasse');
  const { criteres, force } = evaluerMotDePasse(valeur, regle);
  const niveau = force < 3 ? 'faible' : force === 3 ? 'moyen' : 'fort';
  const couleur = { faible: 'bg-danger', moyen: 'bg-primary', fort: 'bg-success' }[niveau];

  return (
    <div>
      <div className="flex items-center gap-3">
        <div aria-hidden className="flex flex-1 gap-1">
          {CRITERES.map((critere, i) => (
            <span key={critere} className={clsx('h-1 flex-1 rounded-full', i < force ? couleur : 'bg-surface-3')} />
          ))}
        </div>
        <p aria-live="polite" className="text-caption text-text-2">
          <span className="sr-only">{t('robustesse')} </span>
          {valeur && t(`force.${niveau}`)}
        </p>
      </div>
      <ul className="mt-3 flex flex-col gap-1.5">
        {CRITERES.map((critere) => {
          const respecte = criteres[critere];
          const Icone = respecte ? CheckCircleIcon : CircleIcon;
          return (
            <li key={critere} className="flex items-center gap-2 text-label font-medium text-text-2">
              <Icone
                className={clsx('size-4.5 shrink-0', respecte ? 'text-success' : 'text-text-3')}
                weight={respecte ? 'fill' : 'regular'}
                aria-label={respecte ? t('respecte') : t('nonRespecte')}
              />
              {critere === 'special' && !regle.specialObligatoire
                ? t('criteres.specialConseille')
                : t(`criteres.${critere}`, { nombre: regle.longueurMinimale })}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
