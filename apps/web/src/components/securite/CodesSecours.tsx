'use client';

import { DownloadSimpleIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { BoutonCopier } from '@/components/ui/BoutonCopier';
import { CaseACocher } from '@/components/ui/Controles';

interface Props {
  codes: string[];
  libelleFin?: string;
  surFin: () => void;
}

/** Affichés une seule fois : il faut confirmer les avoir gardés avant de continuer. */
export function CodesSecours({ codes, libelleFin, surFin }: Props) {
  const t = useTranslations('securite.codes');
  const commun = useTranslations('commun');
  const [gardes, setGardes] = useState(false);
  const texte = codes.join('\n');

  const telecharger = () => {
    const adresse = URL.createObjectURL(new Blob([`${commun('marque')}\n\n${texte}\n`], { type: 'text/plain' }));
    const lien = document.createElement('a');
    lien.href = adresse;
    lien.download = `congo-exchange-${t('fichier')}.txt`;
    lien.click();
    URL.revokeObjectURL(adresse);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-text-2">{t('texte')}</p>
      <ul className="grid grid-cols-2 gap-2.5 tablette:grid-cols-4">
        {codes.map((code) => (
          <li key={code} className="rounded-sm bg-surface-2 py-3 text-center text-body font-bold whitespace-nowrap">
            {code}
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-2.5">
        <Bouton variante="secondaire" taille="compact" onClick={telecharger}>
          <DownloadSimpleIcon className="size-4.5" weight="bold" aria-hidden />
          {t('telecharger')}
        </Bouton>
        <BoutonCopier texte={texte} />
      </div>
      <Bandeau ton="attention">{t('avertissement')}</Bandeau>
      <CaseACocher checked={gardes} onChange={({ target }) => setGardes(target.checked)}>
        {t('enregistres')}
      </CaseACocher>
      <Bouton disabled={!gardes} onClick={surFin}>
        {libelleFin ?? t('terminer')}
      </Bouton>
    </div>
  );
}
