import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SqueletteLignes } from '@/components/metier/Chargement';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Lecture } from '@/components/metier/Lecture';
import { Bouton } from '@/components/ui/Bouton';
import { Carte, LigneListe } from '@/components/ui/Carte';
import { EtatVide } from '@/components/ui/Etats';
import { Feuille } from '@/components/ui/Feuille';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { DeviceMobileIcon } from '@/components/ui/icones';
import { AjoutCompte } from '@/features/mobileMoney/AjoutCompte';
import { GestionCompte } from '@/features/mobileMoney/GestionCompte';
import { useComptesMobileMoney, type CompteMobileMoney } from '@/features/mobileMoney/requetes';
import { useEnLigne } from '@/services/reseau';
import { space } from '@/theme';

export default function EcranMobileMoney() {
  const { t } = useTranslation();
  const enLigne = useEnLigne();
  const requete = useComptesMobileMoney();
  const [ajout, setAjout] = useState(false);
  const [modifie, setModifie] = useState<CompteMobileMoney>();
  const [remplace, setRemplace] = useState<CompteMobileMoney>();
  return (
    <EcranEmpile
      titre={t('mobileMoney.titre')}
      dateDonnees={requete.dataUpdatedAt}
      pied={
        requete.data && (
          <Bouton libelle={t('mobileMoney.ajouter')} disabled={!enLigne} onPress={() => setAjout(true)} />
        )
      }
    >
      <Lecture requete={requete} attente={<SqueletteLignes nombre={2} />}>
        {(comptes) =>
          comptes.length === 0 ? (
            <EtatVide icone={DeviceMobileIcon} titre={t('mobileMoney.titre')} texte={t('mobileMoney.aucun')} />
          ) : (
            <Carte style={{ paddingVertical: space[0] }}>
              {comptes.map((compte, i) => (
                <LigneListe
                  key={compte.idCompteMobileMoney}
                  derniere={i === comptes.length - 1}
                  visuel={<PastilleOperateur nom={compte.operateur.nom} couleur={compte.operateur.couleurMarque} />}
                  titre={compte.operateur.nom}
                  detail={[
                    compte.numeroMasque,
                    compte.estParDefaut && t('mobileMoney.parDefaut'),
                    !compte.estDisponible && t('mobileMoney.indisponible'),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  onPress={enLigne ? () => setModifie(compte) : undefined}
                />
              ))}
            </Carte>
          )
        }
      </Lecture>
      <Feuille
        ouverte={modifie !== undefined}
        surFermeture={() => setModifie(undefined)}
        titre={modifie?.operateur.nom ?? ''}
      >
        {modifie && (
          <GestionCompte
            compte={modifie}
            surFin={() => setModifie(undefined)}
            surChangement={() => {
              setRemplace(modifie);
              setModifie(undefined);
            }}
          />
        )}
      </Feuille>
      <AjoutCompte ouverte={ajout} surFermeture={() => setAjout(false)} />
      <AjoutCompte ouverte={remplace !== undefined} surFermeture={() => setRemplace(undefined)} remplace={remplace} />
    </EcranEmpile>
  );
}
