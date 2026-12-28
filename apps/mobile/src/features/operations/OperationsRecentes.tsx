import { router } from 'expo-router';
import { View } from 'react-native';
import { SqueletteLignes } from '@/components/metier/Chargement';
import { EnTeteSection } from '@/components/metier/EnTeteSection';
import { Lecture } from '@/components/metier/Lecture';
import { Texte } from '@/components/ui/Texte';
import { space } from '@/theme';
import { LigneOperation } from './LigneOperation';
import { useOperationsRecentes } from './requetes';

interface PropsRecentes {
  titre: string;
  /** Texte affiché quand il n'y a aucune opération ; sans lui, la section disparaît. */
  vide?: string;
  /** Limite la liste à une crypto. */
  symbole?: string;
}

const NOMBRE = 4;

export function OperationsRecentes({ titre, vide, symbole }: PropsRecentes) {
  const requete = useOperationsRecentes(NOMBRE, symbole);
  const aDesOperations = Boolean(requete.data?.total);
  if (!vide && requete.data && !aDesOperations) return null;
  return (
    <View style={{ gap: space[1] }}>
      <EnTeteSection
        titre={titre}
        surToutVoir={
          aDesOperations
            ? () => router.push({ pathname: '/portefeuille/activite', params: symbole ? { symbole } : {} })
            : undefined
        }
      />
      <Lecture requete={requete} attente={<SqueletteLignes nombre={3} />}>
        {({ donnees }) =>
          donnees.length > 0 ? (
            <View>
              {donnees.map((operation) => (
                <LigneOperation key={operation.reference} operation={operation} />
              ))}
            </View>
          ) : (
            <Texte variante="bodySmall" couleur="text2">
              {vide}
            </Texte>
          )
        }
      </Lecture>
    </View>
  );
}
