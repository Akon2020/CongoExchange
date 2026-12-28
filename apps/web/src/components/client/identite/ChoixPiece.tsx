import { useTranslations } from 'next-intl';
import { ICONES_DOCUMENT, PIECES, type Piece } from '@/components/identite/textes';

export function ChoixPiece({ valeur, surChoix }: { valeur: Piece; surChoix: (piece: Piece) => void }) {
  const t = useTranslations('client.identite');
  const types = useTranslations('identite.types');
  return (
    <fieldset>
      <legend className="mb-2 text-label text-text-2">{t('typeDocument')}</legend>
      <div className="grid gap-3 tablette:grid-cols-3">
        {(Object.keys(PIECES) as Piece[]).map((piece) => {
          const Icone = ICONES_DOCUMENT[piece];
          return (
            <label
              key={piece}
              className="flex min-h-13.5 cursor-pointer items-center gap-3 rounded-md border px-4 text-body-small font-semibold transition has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
            >
              <Icone className="size-5.5 shrink-0" aria-hidden />
              <span className="flex-1">{types(piece)}</span>
              <input
                type="radio"
                name="typeDocument"
                value={piece}
                checked={piece === valeur}
                onChange={() => surChoix(piece)}
                className="size-5 shrink-0 appearance-none rounded-full border-2 border-text-3 outline-none checked:border-primary checked:bg-primary checked:ring-2 checked:ring-primary-soft checked:ring-inset"
              />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
