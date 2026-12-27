import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Bandeau } from '@/components/ui/Bandeau';
import { CodesSecours } from '@/features/securite/CodesSecours';
import { FormulaireConfirmation } from '@/features/securite/FormulaireConfirmation';
import { CLE_SECURITE, servicesSecurite } from '@/features/securite/services';
import { useRetourMateriel } from '@/hooks/useRetourMateriel';

const terminer = () => router.dismissTo({ pathname: '/profil/securite', params: { succes: 'codes' } });

export default function EcranCodesSecours() {
  const { t } = useTranslation();
  const requetes = useQueryClient();
  const [codes, setCodes] = useState<string[] | null>(null);
  // Les codes ne sont affichés qu'une fois : il faut confirmer les avoir gardés pour quitter l'écran.
  useRetourMateriel(codes ? () => undefined : undefined);

  if (codes) {
    return (
      <EcranEmpile titre={t('securite.codes.titre')} surRetour={null}>
        <CodesSecours codes={codes} surFin={terminer} />
      </EcranEmpile>
    );
  }
  return (
    <FormulaireConfirmation
      titre={t('securite.codes.regenerer')}
      avecCode
      libelleEnvoi={t('securite.codes.regenerer')}
      surConfirmation={async (confirmation) => {
        const { codesSecours } = await servicesSecurite.regenererCodes(confirmation);
        void requetes.invalidateQueries({ queryKey: CLE_SECURITE });
        setCodes(codesSecours);
      }}
    >
      <Bandeau ton="attention" texte={t('securite.codes.texteRegenerer')} />
    </FormulaireConfirmation>
  );
}
