import { creerPushExpo } from './expoPush';
import { RefusDefinitif } from './messagerie';

const MESSAGE = {
  destinataire: 'ExponentPushToken[essai-essai]',
  objet: 'Achat terminé',
  texte: 'Vos 50 USDT ont été envoyés.',
  donnees: { code: 'achatTermine', reference: 'CE-48213' },
};
const appel = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
const repondre = (statut: number, corps: unknown) =>
  appel.mockResolvedValueOnce(new Response(JSON.stringify(corps), { status: statut }));
const envoyer = () => {
  const transporter = creerPushExpo({ EXPO_PUSH_ACTIF: true, EXPO_PUSH_JETON: 'jeton-essai' });
  if (!transporter) throw new Error('Transporteur absent');
  return transporter(MESSAGE);
};

const origine = globalThis.fetch;
beforeAll(() => {
  globalThis.fetch = appel;
});
afterAll(() => {
  globalThis.fetch = origine;
});

it('reste éteint sans réglage', () => {
  expect(creerPushExpo({ EXPO_PUSH_ACTIF: false, EXPO_PUSH_JETON: undefined })).toBeUndefined();
});

it('envoie le titre, le texte et de quoi ouvrir le bon écran', async () => {
  repondre(200, { data: { status: 'ok', id: 'recu-1' } });
  await expect(envoyer()).resolves.toEqual({ idExterne: 'recu-1' });
  const [adresse, requete] = appel.mock.calls[0] ?? [];
  expect(adresse).toBe('https://exp.host/--/api/v2/push/send');
  expect(JSON.parse(requete?.body as string)).toEqual({
    to: MESSAGE.destinataire,
    title: MESSAGE.objet,
    body: MESSAGE.texte,
    data: MESSAGE.donnees,
    sound: 'default',
  });
  expect(new Headers(requete?.headers).get('authorization')).toBe('Bearer jeton-essai');
});

it("distingue un refus définitif d'un refus passager", async () => {
  repondre(200, { data: { status: 'error', details: { error: 'DeviceNotRegistered' } } });
  await expect(envoyer()).rejects.toEqual(new RefusDefinitif('DeviceNotRegistered'));
  repondre(200, { data: { status: 'error', details: { error: 'MessageRateExceeded' } } });
  await expect(envoyer()).rejects.toMatchObject({ name: 'Error', code: 'MessageRateExceeded' });
  repondre(503, {});
  await expect(envoyer()).rejects.toMatchObject({ name: 'Error', code: 'HTTP_503' });
});
