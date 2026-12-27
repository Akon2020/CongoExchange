import type { ComponentType } from 'react';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { Champ, type PropsChamp } from '@/components/ui/Champ';
import { useMessageChamp } from '@/hooks/useErreurs';

interface PropsChampControle<T extends FieldValues> extends Omit<PropsChamp, 'value' | 'onChangeText' | 'ref' | 'valide'> {
  control: Control<T>;
  name: FieldPath<T>;
  /** Affiche la coche verte quand la valeur a été vérifiée. */
  avecCoche?: boolean;
  /** Champ à afficher, par exemple `ChampMotDePasse`. */
  composant?: ComponentType<PropsChamp>;
}

/** Champ relié à un formulaire. L'erreur du formulaire passe avant celle transmise par l'écran. */
export function ChampControle<T extends FieldValues>({
  control,
  name,
  avecCoche = false,
  composant: Composant = Champ,
  erreur,
  onBlur,
  ...props
}: PropsChampControle<T>) {
  const messageChamp = useMessageChamp();
  const {
    field: { ref, value, onChange, onBlur: surSortie },
    fieldState,
  } = useController({ control, name });
  const message = messageChamp(fieldState.error?.message) ?? erreur;
  return (
    <Composant
      {...props}
      ref={ref}
      value={value}
      onChangeText={onChange}
      onBlur={(evenement) => {
        surSortie();
        onBlur?.(evenement);
      }}
      valide={avecCoche && fieldState.isTouched && !fieldState.invalid && !message}
      erreur={message}
    />
  );
}
