import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { EtiquetteStatut, STATUTS_OPERATION, type StatutOperation } from '@/components/ui/EtiquetteStatut';
import fr from '@/messages/fr.json';
import tokens from '../../../../docs/design/02-design-system/tokens/tokens.json';

describe("statuts d'opération", () => {
  it('correspondent aux statuts, icônes et tons des tokens', () => {
    const attendu = Object.entries(tokens.operationStatus).map(([cle, { icon, tone }]) => [cle, `${icon}Icon`, tone]);
    const obtenu = Object.entries(STATUTS_OPERATION).map(([cle, { icone, ton }]) => [cle, icone.displayName, ton]);
    expect(obtenu).toEqual(attendu);
  });

  it.each(Object.entries(tokens.operationStatus))('affiche le libellé de %s', (cle, { label }) => {
    render(
      <NextIntlClientProvider locale="fr" messages={fr}>
        <EtiquetteStatut statut={cle as StatutOperation} />
      </NextIntlClientProvider>,
    );
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
