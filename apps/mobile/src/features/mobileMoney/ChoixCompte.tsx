import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SqueletteLignes } from '@/components/metier/Chargement';
import { Lecture } from '@/components/metier/Lecture';
import { Radio } from '@/components/ui/Controles';
import { Drapeau } from '@/components/ui/Drapeau';
import { Feuille } from '@/components/ui/Feuille';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { PlusIcon } from '@/components/ui/icones';
import { creerStyles, size, space, useTheme } from '@/theme';
import { AjoutCompte } from './AjoutCompte';
import { useComptesMobileMoney, usePaysDuCompte, type CompteMobileMoney } from './requetes';

/** Compte choisi, ou celui par défaut tant que rien n'est choisi. */
export function useCompteChoisi() {
  const { data } = useComptesMobileMoney();
  const [idChoisi, choisir] = useState<string>();
  const disponibles = data?.filter(({ estDisponible }) => estDisponible) ?? [];
  const compte = disponibles.find(({ idCompteMobileMoney }) => idCompteMobileMoney === idChoisi) ?? disponibles[0];
  return { compte, choisir };
}

interface Props {
  ouverte: boolean;
  surFermeture: () => void;
  titre: string;
  compte?: CompteMobileMoney;
  surChoix: (idCompte: string) => void;
}

/** Comptes du client, puis les opérateurs de son pays où il n'a pas encore de numéro. */
export function FeuilleComptes({ ouverte, surFermeture, titre, compte, surChoix }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const requete = useComptesMobileMoney();
  const pays = usePaysDuCompte();
  // Gardé après la fermeture : la feuille garde son contenu pendant qu'elle descend.
  const [ajout, setAjout] = useState<{ operateur: string; ouvert: boolean }>();
  const choisir = (id: string) => {
    surChoix(id);
    surFermeture();
  };
  return (
    <>
      <Feuille ouverte={ouverte} surFermeture={surFermeture} titre={titre}>
        {pays && (
          <View style={styles.pays}>
            <Drapeau code={pays.codeIso2} />
            <Texte variante="label" couleur="text2">
              {t('echange.moyens', { pays: pays.nom })}
            </Texte>
          </View>
        )}
        <Lecture requete={requete} attente={<SqueletteLignes nombre={3} />}>
          {(comptes) => (
            <>
              <View accessibilityRole="radiogroup" accessibilityLabel={titre}>
                {comptes.map(({ idCompteMobileMoney, operateur, numeroMasque, estDisponible }) => {
                  const actif = idCompteMobileMoney === compte?.idCompteMobileMoney;
                  const detail = estDisponible ? numeroMasque : t('mobileMoney.indisponible');
                  return (
                    <Pression
                      key={idCompteMobileMoney}
                      accessibilityRole="radio"
                      accessibilityLabel={`${operateur.nom}, ${detail}`}
                      accessibilityState={{ checked: actif, disabled: !estDisponible }}
                      disabled={!estDisponible}
                      onPress={() => choisir(idCompteMobileMoney)}
                      style={[styles.ligne, !estDisponible && styles.indisponible]}
                    >
                      <Operateur nom={operateur.nom} couleur={operateur.couleurMarque} detail={detail} />
                      <Radio actif={actif} />
                    </Pression>
                  );
                })}
              </View>
              {pays?.operateurs
                .filter(({ code }) => !comptes.some(({ operateur }) => operateur.code === code))
                .map(({ code, nom, couleurMarque }) => (
                  <Pression
                    key={code}
                    accessibilityLabel={`${nom}, ${t('mobileMoney.ajouterNumero')}`}
                    onPress={() => {
                      surFermeture();
                      setAjout({ operateur: code, ouvert: true });
                    }}
                    style={styles.ligne}
                  >
                    <Operateur nom={nom} couleur={couleurMarque} detail={t('mobileMoney.ajouterNumero')} />
                    <PlusSigne />
                  </Pression>
                ))}
              {comptes.length === 0 && pays?.operateurs.length === 0 && (
                <Texte variante="bodySmall" couleur="text2">
                  {t('mobileMoney.aucunOperateur')}
                </Texte>
              )}
            </>
          )}
        </Lecture>
      </Feuille>
      <AjoutCompte
        ouverte={ajout?.ouvert ?? false}
        surFermeture={() => setAjout((avant) => avant && { ...avant, ouvert: false })}
        operateur={ajout?.operateur}
        surAjout={({ idCompteMobileMoney }) => surChoix(idCompteMobileMoney)}
      />
    </>
  );
}

function PlusSigne() {
  const { couleurs } = useTheme();
  return <PlusIcon size={22} color={couleurs.text2} weight="bold" />;
}

function Operateur({ nom, couleur, detail }: { nom: string; couleur: string | null; detail: string }) {
  return (
    <>
      <PastilleOperateur nom={nom} couleur={couleur} />
      <View style={{ flex: 1 }}>
        <Texte variante="subtitle">{nom}</Texte>
        <Texte variante="caption" couleur="text2">
          {detail}
        </Texte>
      </View>
    </>
  );
}

const useStyles = creerStyles(() => ({
  pays: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  ligne: { minHeight: size.listRow, flexDirection: 'row', alignItems: 'center', gap: space[2] },
  indisponible: { opacity: 0.6 },
}));
