import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Bouton } from '@/components/ui/Bouton';
import { Champ } from '@/components/ui/Champ';
import { Progression } from '@/components/ui/Etats';
import { estActif } from '@/lib/navigation';

describe('Bouton', () => {
  it('se déclenche au clic', async () => {
    const action = vi.fn();
    render(<Bouton onClick={action}>Continuer</Bouton>);
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }));
    expect(action).toHaveBeenCalledOnce();
  });

  it("n'envoie rien une seconde fois pendant le chargement", async () => {
    const action = vi.fn();
    const envoi = vi.fn((evenement: React.FormEvent) => evenement.preventDefault());
    render(
      <form onSubmit={envoi}>
        <Bouton type="submit" chargement onClick={action}>
          Envoi
        </Bouton>
      </form>,
    );
    const bouton = screen.getByRole('button', { name: 'Envoi' });
    await userEvent.click(bouton);
    expect(action).not.toHaveBeenCalled();
    expect(envoi).not.toHaveBeenCalled();
    expect(bouton).toHaveAttribute('aria-busy', 'true');
  });
});

describe('Champ', () => {
  it("relie le libellé et le message d'erreur à la saisie", () => {
    render(<Champ libelle="Adresse email" erreur="Adresse email incomplète." />);
    const saisie = screen.getByLabelText('Adresse email');
    expect(saisie).toBeInvalid();
    expect(saisie).toHaveAccessibleDescription('Adresse email incomplète.');
  });
});

describe('Progression', () => {
  it("annonce l'étape en cours", () => {
    render(<Progression etape={2} total={3} libelle="Étape 2 sur 3" nomEtape="Adresse" />);
    expect(screen.getByRole('progressbar', { name: 'Adresse' })).toHaveAttribute('aria-valuetext', 'Étape 2 sur 3');
  });
});

describe('estActif', () => {
  it.each([
    ['/profil', '/profil', true],
    ['/profil/securite', '/profil', true],
    ['/profils', '/profil', false],
    ['/', '/tarifs', false],
  ])('%s pour le lien %s : %s', (chemin, href, attendu) => {
    expect(estActif(chemin, href)).toBe(attendu);
  });
});
