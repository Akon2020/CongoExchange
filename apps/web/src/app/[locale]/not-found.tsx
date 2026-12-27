import { useTranslations } from 'next-intl';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { LogoAccueil } from '@/components/marque/Logo';
import { LienBouton } from '@/components/ui/Bouton';

export default function PageIntrouvable() {
  const t = useTranslations();
  return (
    <div className="conteneur flex min-h-dvh flex-col">
      <header className="flex h-20 items-center">
        <LogoAccueil />
      </header>
      <main id={ID_CONTENU} className="flex flex-1 flex-col items-center justify-center pb-20 text-center">
        <p aria-hidden data-exempt-contraste className="text-[6.875rem] leading-none font-extrabold tracking-tighter text-primary">
          404
        </p>
        <h1 className="mt-6 text-h2">{t('erreurs.introuvable.titre')}</h1>
        <p className="mt-2 text-body-small text-text-2">{t('erreurs.introuvable.texte')}</p>
        <div className="mt-6 flex flex-col items-center gap-3 tablette:flex-row">
          <LienBouton href="/">{t('commun.retourAccueil')}</LienBouton>
          <LienBouton href="/assistance" variante="contour">
            {t('commun.contacterAssistance')}
          </LienBouton>
        </div>
      </main>
    </div>
  );
}
