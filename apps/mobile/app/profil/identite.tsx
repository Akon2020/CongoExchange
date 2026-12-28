import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SqueletteLignes } from '@/components/metier/Chargement';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Lecture } from '@/components/metier/Lecture';
import { DemandeIdentite } from '@/features/identite/DemandeIdentite';
import { useIdentite } from '@/features/identite/requetes';
import { DocumentsARenvoyer, DocumentsEnvoyes, IdentiteVerifiee } from '@/features/identite/SuiviIdentite';

export default function EcranIdentite() {
  const { t } = useTranslation();
  const requete = useIdentite();
  const [renvoi, setRenvoi] = useState(false);
  if (!requete.data) {
    return (
      <EcranEmpile titre={t('profil.identite.titre')}>
        <Lecture requete={requete} attente={<SqueletteLignes nombre={4} />}>
          {() => null}
        </Lecture>
      </EcranEmpile>
    );
  }
  const { etat, demande } = requete.data;
  if (etat === 'verifiee') return <IdentiteVerifiee demande={demande} />;
  if (etat === 'enAttente') return <DocumentsEnvoyes />;
  if (etat !== 'nonVerifiee' && !renvoi) {
    return <DocumentsARenvoyer etat={etat} motif={demande?.motif} surRenvoi={() => setRenvoi(true)} />;
  }
  return <DemandeIdentite estRenvoi={renvoi} />;
}
