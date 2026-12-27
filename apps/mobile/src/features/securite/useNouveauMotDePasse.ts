import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useFormState } from 'react-hook-form';
import { z } from 'zod';
import { cle } from '@/hooks/useErreurs';
import { useParametreNombre } from '@/features/configuration/useParametres';
import { evaluerMotDePasse } from '@/utils/motDePasse';

/** Formulaire du nouveau mot de passe et de sa confirmation, avec les critères de l'API. */
export function useNouveauMotDePasse() {
  const longueurMinimale = useParametreNombre('motDePasse.longueurMinimaleClient');
  const schema = z
    .object({ actuel: z.string(), nouveau: z.string(), confirmation: z.string() })
    .superRefine(({ nouveau, confirmation }, contexte) => {
      if (!evaluerMotDePasse(nouveau, longueurMinimale ?? 1).estAccepte) {
        contexte.addIssue({ code: 'custom', path: ['nouveau'], message: cle('motDePasseFaible') });
      }
      if (nouveau !== confirmation) {
        contexte.addIssue({ code: 'custom', path: ['confirmation'], message: cle('motDePasseDifferent') });
      }
    });
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { actuel: '', nouveau: '', confirmation: '' },
    mode: 'onTouched',
  });
  // L'objet de useForm garde la même référence : son état, recopié ici, ne se mettrait pas à jour.
  const { isSubmitting, isValid } = useFormState({ control });
  return { control, handleSubmit, isSubmitting, isValid, longueurMinimale };
}
