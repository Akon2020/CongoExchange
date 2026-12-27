import { useRef } from 'react';

/** Insère du texte à l'endroit du curseur, ou autour de la sélection, puis rend le focus au champ. */
export function useInsertion(surChangement: (texte: string) => void) {
  const zone = useRef<HTMLTextAreaElement>(null);
  const transformer = (transformation: (selection: string) => { texte: string; curseur?: number }) => {
    const element = zone.current;
    if (!element) return;
    const { selectionStart: debut, selectionEnd: fin, value } = element;
    const { texte, curseur = texte.length } = transformation(value.slice(debut, fin));
    surChangement(value.slice(0, debut) + texte + value.slice(fin));
    // Le nouveau texte n'est dans le champ qu'après l'affichage.
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(debut + curseur, debut + curseur);
    });
  };
  return { zone, transformer };
}
