import { createHmac } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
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
  constructor(
    readonly secret: string,
    private dernierPas = 0,
  ) {}

  /** Secret et dernier code donné, pour qu'une reprise ne redonne pas le même code. */
  toString(): string {
    return `${this.secret} ${this.dernierPas}`;
  }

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

/** Compte du Super administrateur créé par `equipe.spec.ts`, repris par `operations.spec.ts`. */
const APPLICATION_ADMIN = join(tmpdir(), 'congo-exchange-parcours-admin.txt');
export const garderApplication = (application: ApplicationAuthentification) =>
  writeFileSync(APPLICATION_ADMIN, application.toString());
export function reprendreApplication() {
  const [secret = '', pas] = readFileSync(APPLICATION_ADMIN, 'utf8').split(' ');
  return new ApplicationAuthentification(secret, Number(pas));
}

export async function garderCodesSecours(page: Page): Promise<string[]> {
  await expect(page.getByText('Ces codes ne seront plus affichés.')).toBeVisible();
  const codes = (await page.locator('main li').allInnerTexts()).filter((t) => /^\w{4}-\w{4}$/.test(t));
  expect(codes).toHaveLength(8);
  await page.getByLabel("J'ai enregistré mes codes de secours").check();
  return codes;
}

export const MOT_DE_PASSE_EQUIPE = 'Kivu-Equipe-2026!';

/** De l'invitation au back-office, application d'authentification comprise. */
export async function rejoindre(page: Page, lien: string) {
  await page.goto(lien);
  await expect(page).toHaveURL('/admin/rejoindre');
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(MOT_DE_PASSE_EQUIPE);
  await page.getByLabel('Confirmer le mot de passe').fill(MOT_DE_PASSE_EQUIPE);
  await page.getByRole('button', { name: 'Continuer' }).click();
  const application = await lierApplication(page);
  await page.getByRole('button', { name: 'Activer et accéder au back-office' }).click();
  await garderCodesSecours(page);
  await page.getByRole('button', { name: 'Accéder au back-office' }).click();
  await page.waitForURL('/admin');
  return application;
}

export async function inviter(admin: Page, nom: string, email: string, role: RegExp) {
  await admin.getByRole('button', { name: 'Inviter' }).click();
  await admin.getByLabel('Nom complet').fill(nom);
  await admin.getByLabel('Email professionnel').fill(email);
  await admin.getByRole('radio', { name: role }).check();
  await admin.getByRole('button', { name: "Envoyer l'invitation" }).click();
  await expect(admin.getByText(`Invitation envoyée à ${email}.`)).toBeVisible();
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
