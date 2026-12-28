import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Bouton } from '@/components/ui/Bouton';
import { Puce } from '@/components/ui/Controles';
import { Feuille } from '@/components/ui/Feuille';
import { Texte } from '@/components/ui/Texte';
import { space } from '@/theme';
import { JOURS, SANS_FILTRE, STATUTS, TYPES, versApi, type FiltresActivite } from './filtres';
import { useNombreOperations } from './requetes';

interface PropsFeuilleFiltres {
  ouverte: boolean;
  surFermeture: () => void;
  filtres: FiltresActivite;
  /** Filtres qui ne se règlent pas ici, mais comptent dans le nombre d'opérations annoncé. */
  autres: { symbole?: string; recherche?: string };
  surApplication: (filtres: FiltresActivite) => void;
}

export function FeuilleFiltres({ ouverte, surFermeture, ...props }: PropsFeuilleFiltres) {
  const { t } = useTranslation();
  return (
    <Feuille ouverte={ouverte} surFermeture={surFermeture} titre={t('operations.filtrer')}>
      {/* Monté à chaque ouverture : un choix abandonné ne réapparaît pas. */}
      {ouverte && <Choix {...props} />}
    </Feuille>
  );
}

function Choix({ filtres, autres, surApplication }: Omit<PropsFeuilleFiltres, 'ouverte' | 'surFermeture'>) {
  const { t } = useTranslation();
  const [choix, setChoix] = useState(filtres);
  const { data: nombre } = useNombreOperations({ ...versApi(choix), ...autres });
  const basculer = (type: (typeof TYPES)[number]) =>
    setChoix({
      ...choix,
      types: choix.types.includes(type) ? choix.types.filter((autre) => autre !== type) : [...choix.types, type],
    });
  return (
    <View style={{ gap: space[4] }}>
      <Groupe titre={t('operations.type')}>
        {TYPES.map((type) => (
          <Puce
            key={type}
            signe="coche"
            libelle={t(`operations.types.${type}`)}
            active={choix.types.includes(type)}
            onPress={() => basculer(type)}
          />
        ))}
      </Groupe>
      <Groupe titre={t('operations.statut')}>
        {(Object.keys(STATUTS) as (keyof typeof STATUTS)[]).map((statut) => (
          <Puce
            key={statut}
            libelle={t(`operations.statuts.${statut}`)}
            active={statut === choix.statut}
            onPress={() => setChoix({ ...choix, statut })}
          />
        ))}
      </Groupe>
      <Groupe titre={t('operations.periode')}>
        {(Object.keys(JOURS) as (keyof typeof JOURS)[]).map((periode) => (
          <Puce
            key={periode}
            libelle={t(`operations.periodes.${periode}`)}
            active={periode === choix.periode}
            onPress={() => setChoix({ ...choix, periode })}
          />
        ))}
      </Groupe>
      <View style={{ flexDirection: 'row', gap: space[2] }}>
        <Bouton libelle={t('commun.effacer')} variante="contour" onPress={() => setChoix(SANS_FILTRE)} />
        <View style={{ flex: 1 }}>
          <Bouton
            libelle={nombre === undefined ? t('operations.voir') : t('operations.voir', { count: nombre })}
            onPress={() => surApplication(choix)}
          />
        </View>
      </View>
    </View>
  );
}

function Groupe({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <View style={{ gap: space[1] }}>
      <Texte variante="label" couleur="text2" accessibilityRole="header">
        {titre}
      </Texte>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>{children}</View>
    </View>
  );
}
