import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TexteMisEnForme } from '@/components/commun/TexteMisEnForme';

describe('TexteMisEnForme', () => {
  it('affiche le gras, les listes et les liens', () => {
    const { container } = render(
      <TexteMisEnForme
        texte={'Composez *501#, puis *1#. Envoyez **10 $** au _{{numero_marchand}}_.\n1. Gardez le SMS\n2. [Aide](https://exemple.com/aide)'}
      />,
    );
    expect(screen.getByText('10 $').tagName).toBe('STRONG');
    expect(screen.getByText('{{numero_marchand}}').tagName).toBe('EM');
    expect(container).toHaveTextContent('Composez *501#, puis *1#.');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Aide' })).toHaveAttribute('href', 'https://exemple.com/aide');
  });

  it("n'interprète ni balise HTML ni lien dangereux", () => {
    const { container } = render(<TexteMisEnForme texte={'<img src=x> [clic](javascript:alert(1))'} />);
    expect(container.querySelector('img, a')).toBeNull();
    expect(container).toHaveTextContent('<img src=x>');
  });
});
