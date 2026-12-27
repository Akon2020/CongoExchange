import { ArrowRightIcon, ReceiptIcon, ShieldCheckIcon, WhatsappLogoIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { LienBouton } from '@/components/ui/Bouton';

const ATOUTS = [
  { cle: 'atoutFrais', icone: ReceiptIcon },
  { cle: 'atoutSuivi', icone: ShieldCheckIcon },
  { cle: 'atoutAssistance', icone: WhatsappLogoIcon },
] as const;

/** Bandeau d'ouverture seulement : le reste de l'accueil est prévu en phase 8. */
export default function PageAccueil() {
  const t = useTranslations('public.accueil');
  return (
    <section className="fond-nuit text-white">
      <div className="conteneur flex flex-col items-center pt-30 pb-20 text-center bureau:items-start bureau:pt-50 bureau:pb-40 bureau:text-left">
        <h1 className="max-w-3xl text-[2.25rem] leading-[1.15] font-extrabold tracking-tight tablette:text-[3rem] bureau:max-w-2xl bureau:text-[3.75rem] bureau:leading-[1.08]">
          {t.rich('titre', { accent: (texte) => <span className="text-primary">{texte}</span> })}
        </h1>
        <p className="mt-5 max-w-135 text-subtitle leading-relaxed font-normal text-white/75 tablette:text-[1.1875rem]">
          {t('texte')}
        </p>
        <div className="mt-8 flex w-full flex-col gap-3 tablette:w-auto tablette:flex-row">
          <LienBouton href="/inscription">
            {t('creerCompte')}
            <ArrowRightIcon className="size-4.5" weight="bold" aria-hidden />
          </LienBouton>
          <LienBouton href="/tarifs" variante="contourNuit">
            {t('voirTarifs')}
          </LienBouton>
        </div>
        <ul className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-3 text-body-small font-medium text-white/85">
          {ATOUTS.map(({ cle, icone: Icone }) => (
            <li key={cle} className="flex items-center gap-2">
              <Icone className="size-4.5 text-primary" weight="fill" aria-hidden />
              {t(cle)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
