import { createHmac } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';

/** Hors production et sans SMTP, l'API écrit ses emails dans un dossier. */
const DOSSIER = process.env.DOSSIER_COURRIELS ?? '../api/tmp/courriels';

export async function attendreCourriel(destinataire: string, motif: RegExp, dejaLus: Set<string>): Promise<string> {
  let trouve = '';
  await expect
    .poll(
      () => {
        const fichiers = readdirSync(DOSSIER).filter((nom) => !dejaLus.has(nom));
        for (const nom of fichiers.sort().reverse()) {
          const texte = readFileSync(join(DOSSIER, nom), 'utf8');
          const resultat = motif.exec(texte);
          if (!texte.includes(destinataire) || !resultat) continue;
          dejaLus.add(nom);
          trouve = resultat[1] ?? resultat[0];
          return true;
        }
        return false;
      },
      { message: `email attendu pour ${destinataire}` },
    )
    .toBe(true);
  return trouve;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Joue le rôle de l'application d'authentification. Chaque code ne sert qu'une fois, comme l'exige l'API. */
export class ApplicationAuthentification {
  private dernierPas = 0;

  constructor(private readonly secret: string) {}

  async code(): Promise<string> {
    const courant = () => Math.floor(Date.now() / 30_000);
    // L'API accepte un intervalle d'avance.
    while (Math.max(courant(), this.dernierPas + 1) > courant() + 1) {
      await new Promise((suite) => setTimeout(suite, 500));
    }
    this.dernierPas = Math.max(courant(), this.dernierPas + 1);
    return this.calculer(this.dernierPas);
  }

  private calculer(pas: number): string {
    const bits = [...this.secret].map((l) => ALPHABET.indexOf(l).toString(2).padStart(5, '0')).join('');
    const cle = Buffer.from((bits.match(/.{8}/g) ?? []).map((octet) => parseInt(octet, 2)));
    const compteur = Buffer.alloc(8);
    compteur.writeBigUInt64BE(BigInt(pas));
    const condensat = createHmac('sha1', cle).update(compteur).digest();
    const debut = (condensat[19] ?? 0) & 0x0f;
    return String((condensat.readUInt32BE(debut) & 0x7fffffff) % 1_000_000).padStart(6, '0');
  }
}

export async function lierApplication(page: Page): Promise<ApplicationAuthentification> {
  const secret = (await page.locator('form code').innerText()).replace(/\s/g, '');
  const application = new ApplicationAuthentification(secret);
  await page.getByLabel(/code à 6 chiffres/i).fill(await application.code());
  return application;
}

export async function garderCodesSecours(page: Page): Promise<string[]> {
  await expect(page.getByText('Ces codes ne seront plus affichés.')).toBeVisible();
  const codes = (await page.locator('main li').allInnerTexts()).filter((t) => /^\w{4}-\w{4}$/.test(t));
  expect(codes).toHaveLength(8);
  await page.getByLabel("J'ai enregistré mes codes de secours").check();
  return codes;
}

/** Aucun jeton n'est lisible par le code de la page. */
export async function verifierJetonsInvisibles(page: Page): Promise<void> {
  const visible = await page.evaluate(() =>
    JSON.stringify([document.cookie, { ...localStorage }, { ...sessionStorage }]),
  );
  expect(visible).not.toMatch(/ce_(equipe_)?(acces|rafraichissement|appareil)|eyJ/);
  const cookies = (await page.context().cookies()).filter(({ name }) => name.startsWith('ce_'));
  expect(cookies.length).toBeGreaterThanOrEqual(2);
  expect(cookies.every(({ httpOnly, sameSite }) => httpOnly && sameSite === 'Lax')).toBe(true);
}
