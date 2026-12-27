import { notFound } from 'next/navigation';

/** Donne aux adresses inconnues la page 404 dans la langue du visiteur. */
export default function AdresseInconnue() {
  notFound();
}
