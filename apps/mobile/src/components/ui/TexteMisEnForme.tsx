import { Linking, View } from 'react-native';
import { creerStyles, radius, space } from '@/theme';
import { Texte } from './Texte';

// L'étoile simple n'est pas une marque : les codes à composer en contiennent (`*501#`).
const MARQUES = /\*\*(.+?)\*\*|(?<![\w{])_(.+?)_(?![\w}])|\[(.+?)\]\((https:\/\/[^\s)]+)\)/;
const PUCE = /^\s*(?:(\d+)\.|[-*])\s+/;

function EnLigne({ texte }: { texte: string }) {
  const trouve = MARQUES.exec(texte);
  if (!trouve) return texte;
  const [tout, gras, italique, libelle, adresse] = trouve;
  return (
    <>
      {texte.slice(0, trouve.index)}
      {gras && (
        <Texte variante="bodySmall" style={{ fontFamily: 'Figtree_700Bold' }}>
          {gras}
        </Texte>
      )}
      {italique && (
        <Texte variante="bodySmall" style={{ fontStyle: 'italic' }}>
          {italique}
        </Texte>
      )}
      {adresse && (
        <Texte
          variante="bodySmall"
          couleur="primaryText"
          accessibilityRole="link"
          style={{ textDecorationLine: 'underline' }}
          onPress={() => void Linking.openURL(adresse).catch(() => undefined)}
        >
          {libelle}
        </Texte>
      )}
      <EnLigne texte={texte.slice(trouve.index + tout.length)} />
    </>
  );
}

/** Affiche un texte écrit par l'équipe : gras, italique, liens et listes en Markdown. Le reste est rendu tel quel. */
export function TexteMisEnForme({ texte }: { texte: string }) {
  const styles = useStyles();
  const lignes = texte.split('\n').filter((ligne) => ligne.trim() !== '');
  return (
    <View style={{ gap: space[2] }}>
      {lignes.map((ligne, rang) => {
        const puce = PUCE.exec(ligne);
        return (
          <View key={rang} style={styles.ligne}>
            {puce && (
              <View style={styles.numero}>
                <Texte variante="caption" couleur="primaryText" allowFontScaling={false}>
                  {puce[1] ?? '\u2022'}
                </Texte>
              </View>
            )}
            <Texte variante="bodySmall" style={styles.texte}>
              <EnLigne texte={puce ? ligne.slice(puce[0].length) : ligne} />
            </Texte>
          </View>
        );
      })}
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  ligne: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2] },
  numero: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    backgroundColor: couleurs.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texte: { flex: 1, paddingTop: 2 },
}));
