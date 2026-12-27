import type { ReactNode } from 'react';

// L'étoile simple n'est pas une marque : les codes à composer en contiennent (`*501#`).
const MARQUES = /\*\*(.+?)\*\*|(?<![\w{])_(.+?)_(?![\w}])|\[(.+?)\]\((https:\/\/[^\s)]+)\)/;

function mettreEnForme(texte: string): ReactNode[] {
  const trouve = MARQUES.exec(texte);
  if (!trouve) return [texte];
  const [tout, gras, italique, libelle, adresse] = trouve;
  const avant = texte.slice(0, trouve.index);
  const element = gras ? (
    <strong key={trouve.index}>{gras}</strong>
  ) : italique ? (
    <em key={trouve.index}>{italique}</em>
  ) : (
    <a key={trouve.index} href={adresse} target="_blank" rel="noopener noreferrer" className="underline">
      {libelle}
    </a>
  );
  return [avant, element, <span key="suite">{mettreEnForme(texte.slice(trouve.index + tout.length))}</span>];
}

const PUCE = /^\s*(?:(\d+)\.|[-*])\s+/;

/**
 * Affiche un texte écrit par l'équipe : gras, italique, liens et listes en Markdown. Tout le reste est
 * rendu tel quel : aucune balise HTML n'est interprétée.
 */
export function TexteMisEnForme({ texte }: { texte: string }) {
  const blocs: { liste: 'ol' | 'ul' | null; lignes: string[] }[] = [];
  for (const ligne of texte.split('\n').filter((contenu) => contenu.trim() !== '')) {
    const puce = PUCE.exec(ligne);
    const liste = puce ? (puce[1] ? 'ol' : 'ul') : null;
    const dernier = blocs.at(-1);
    const contenu = puce ? ligne.slice(puce[0].length) : ligne;
    if (liste && dernier?.liste === liste) dernier.lignes.push(contenu);
    else blocs.push({ liste, lignes: [contenu] });
  }
  return (
    <div className="flex flex-col gap-1.5 break-words">
      {blocs.map(({ liste: Liste, lignes }, rang) =>
        Liste ? (
          <Liste key={rang} className={Liste === 'ol' ? 'list-decimal pl-5' : 'list-disc pl-5'}>
            {lignes.map((ligne, numero) => (
              <li key={numero}>{mettreEnForme(ligne)}</li>
            ))}
          </Liste>
        ) : (
          <p key={rang}>{mettreEnForme(lignes.join(' '))}</p>
        ),
      )}
    </div>
  );
}
