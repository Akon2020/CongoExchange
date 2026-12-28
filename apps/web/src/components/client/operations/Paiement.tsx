'use client';

import { HashIcon, WarningIcon } from '@phosphor-icons/react/ssr';
import { QRCodeSVG } from 'qrcode.react';
import { useFormatter, useLocale, useNow, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { champRefuse } from '@/components/client/echanger/cotation';
import { Actions, DeuxColonnes, Etapes, Lignes } from '@/components/client/echanger/elements';
import { TexteMisEnForme } from '@/components/commun/TexteMisEnForme';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { BoutonCopier } from '@/components/ui/BoutonCopier';
import { Carte } from '@/components/ui/Carte';
import { Champ } from '@/components/ui/Champ';
import { DepotImage } from '@/components/ui/DepotImage';
import { Feuille } from '@/components/ui/Feuille';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { usePaysDuCompte } from '@/components/client/mobileMoney/AjoutCompte';
import { useActionOperation } from '@/hooks/useEchange';
import { useMessageErreur } from '@/hooks/useErreurs';
import { servicesOperation, type DetailOperation } from '@/lib/api/services';
import {
  formaterAvecUnite,
  formaterDecimal,
  formaterDuree,
  formaterNumero,
  insecable,
  normaliserDecimal,
} from '@/lib/format';
import { Suivi } from './Suivi';

/** Temps qui reste pour payer, calculé sur l'heure d'expiration donnée par l'API. */
function Delai({ titre, expiration }: { titre: string; expiration: string }) {
  const t = useTranslations('client.echange.paiement');
  const maintenant = useNow({ updateInterval: 1000 });
  const secondes = Math.max(0, Math.floor((new Date(expiration).getTime() - maintenant.getTime()) / 1000));
  return (
    <div role="timer" className="rounded-md bg-warning-soft px-4 py-2.5 text-center text-warning">
      <p className="text-caption">{secondes > 0 ? titre : t('delaiPasse')}</p>
      <p className="text-h2 tabular-nums">{formaterDuree(secondes)}</p>
    </div>
  );
}

function ACopier(props: { libelle: string; visuel: ReactNode; affichage: string; texte: string; copier: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="text-label text-text-2">{props.libelle}</p>
      <div className="flex min-h-14 items-center gap-3 rounded-md bg-surface-2 pr-1 pl-4">
        {props.visuel}
        <p className="min-w-0 flex-1 text-body font-semibold break-words tabular-nums">{props.affichage}</p>
        <BoutonCopier texte={props.texte} aria-label={props.copier} className="px-3" />
      </div>
    </div>
  );
}

function EnTetePaiement({ operation, titre, delai }: { operation: DetailOperation; titre: string; delai: string }) {
  const langue = useLocale();
  const { type, montantTotal, codeDevise, symbole, dateExpiration } = operation;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-body-small text-text-2">{titre}</p>
        <p className="text-h1 tablette:text-display">
          {formaterAvecUnite(montantTotal, (type === 'achat' && codeDevise) || symbole, langue)}
        </p>
      </div>
      {dateExpiration && <Delai titre={delai} expiration={dateExpiration} />}
    </div>
  );
}

/** Étape 3 d'un achat : où et combien payer. */
export function PaiementAchat({ operation }: { operation: DetailOperation }) {
  const t = useTranslations('client.echange.paiement');
  const echange = useTranslations('client.echange');
  const langue = useLocale();
  const pays = usePaysDuCompte();
  const [declaration, setDeclaration] = useState(false);
  const { paiement, tiers, reference, numeroMasque, montantTotal, codeDevise } = operation;
  if (!paiement || !codeDevise) return null;
  const operateur = tiers ?? '';
  const numero = pays ? formaterNumero(paiement.numeroMarchand, pays.indicatifTelephonique) : paiement.numeroMarchand;
  const montant = formaterAvecUnite(montantTotal, codeDevise, langue);
  const couleur = pays?.operateurs.find(({ nom }) => nom === tiers)?.couleurMarque ?? null;
  const consignes =
    paiement.instructions?.replaceAll('{{montant}}', montant).replaceAll('{{numero_marchand}}', numero) ??
    (['ouvrir', 'choisir', 'saisir', 'valider'] as const)
      .map((etape, i) => `${i + 1}. ${t(`etapes.${etape}`, { operateur })}`)
      .join('\n');

  return (
    <DeuxColonnes>
      <Carte className="flex flex-col gap-5">
        <Etapes etape={3} total={3} nom={t('titre')} />
        <EnTetePaiement operation={operation} titre={t('payezExactement')} delai={t('expireDans')} />
        <div className="grid gap-4 tablette:grid-cols-2">
          <ACopier
            libelle={t('numeroMarchand', { operateur })}
            visuel={<PastilleOperateur petite nom={operateur} couleur={couleur} />}
            affichage={numero}
            texte={paiement.numeroMarchand}
            copier={t('copierNumero')}
          />
          <ACopier
            libelle={t('reference')}
            visuel={<HashIcon className="size-5 shrink-0 text-text-2" aria-hidden />}
            affichage={reference}
            texte={reference}
            copier={t('copierReference')}
          />
        </div>
        <p className="text-body-small text-text-2">{t('beneficiaire', { titulaire: paiement.titulaire })}</p>
        <div>
          <h2 className="mb-2.5 text-h3">{t('comment')}</h2>
          <TexteMisEnForme texte={consignes} />
        </div>
        {numeroMasque && <Bandeau ton="attention">{t('memeNumero', { numero: insecable(numeroMasque) })}</Bandeau>}
        <Actions>
          <Bouton onClick={() => setDeclaration(true)}>{t('jaiPaye')}</Bouton>
          <Annulation operation={operation} />
        </Actions>
        <DeclarationPaiement operation={operation} ouverte={declaration} surFermeture={() => setDeclaration(false)} />
      </Carte>
      <Carte>
        <h2 className="mb-1 text-h3">{t('votreCommande')}</h2>
        <Lignes
          lignes={[
            { libelle: t('commande'), valeur: reference },
            { libelle: t('achat'), valeur: formaterAvecUnite(operation.montantCrypto, operation.symbole, langue) },
            ...(operation.reseau ? [{ libelle: echange('reseau'), valeur: operation.reseau.nom }] : []),
            {
              libelle: echange('frais', {
                pourcentage: `${formaterDecimal(operation.pourcentageFrais, langue)}\u00a0%`,
              }),
              valeur: formaterAvecUnite(operation.montantFrais, operation.uniteFrais, langue),
            },
            { libelle: t('total'), valeur: montant, forte: true },
          ]}
        />
        <div className="mt-5">
          <Suivi operation={operation} />
        </div>
      </Carte>
    </DeuxColonnes>
  );
}

interface PropsDeclaration {
  operation: DetailOperation;
  ouverte: boolean;
  surFermeture: () => void;
}

/** Identifiant et capture du paiement : facultatifs, ils accélèrent la vérification. */
export function DeclarationPaiement({ operation, ouverte, surFermeture }: PropsDeclaration) {
  const t = useTranslations('client.echange.paiement');
  return (
    <Feuille
      ouverte={ouverte}
      surFermeture={surFermeture}
      titre={t(operation.type === 'vente' ? 'completerEnvoi' : 'declarer')}
    >
      {ouverte && <FormulaireDeclaration operation={operation} surFin={surFermeture} />}
    </Feuille>
  );
}

function FormulaireDeclaration({ operation, surFin }: { operation: DetailOperation; surFin: () => void }) {
  const t = useTranslations('client.echange.paiement');
  const messageErreur = useMessageErreur();
  const vente = useTranslations('client.echange.envoiVente');
  const { type, reference, paiement, statut } = operation;
  const estVente = type === 'vente';
  const champ = estVente ? 'txid' : 'idTransaction';
  const [saisie, setSaisie] = useState((estVente ? operation.txid : paiement?.idTransaction) ?? '');
  const [preuve, setPreuve] = useState<{ nom: string; octets: number }>();
  const declaration = useActionOperation(
    () => servicesOperation.declarer(reference, { [champ]: saisie.trim() || undefined }),
    surFin,
  );
  const estRefuse = champRefuse(declaration.error, champ);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(evenement) => {
        evenement.preventDefault();
        declaration.mutate(undefined);
      }}
    >
      <Champ
        libelle={estVente ? vente('txid') : t('idTransaction')}
        icone={HashIcon}
        value={saisie}
        onChange={({ target }) => setSaisie(target.value)}
        autoComplete="off"
        spellCheck={false}
        maxLength={estVente ? 128 : 60}
        aide={estVente ? undefined : t('idTransactionAide')}
        erreur={estRefuse ? (estVente ? vente('txidInvalide') : t('idTransactionInvalide')) : undefined}
      />
      {!estVente && (
        <DepotImage
          libelle={t('preuve')}
          invite={t(paiement?.preuveEnvoyee ? 'preuveRemplacer' : 'preuveInvite')}
          recue={preuve}
          envoyer={async (image) => {
            await servicesOperation.joindrePreuve(reference, image);
            return { nom: image.name, octets: image.size };
          }}
          surImage={setPreuve}
        />
      )}
      {declaration.error && !estRefuse && <Bandeau ton="erreur">{messageErreur(declaration.error)}</Bandeau>}
      <Bouton type="submit" chargement={declaration.isPending}>
        {t(statut === 'enAttentePaiement' ? 'confirmerPaiement' : 'envoyer')}
      </Bouton>
    </form>
  );
}

/** Étape 2 d'une vente : l'adresse où envoyer les cryptos. */
export function EnvoiVente({ operation }: { operation: DetailOperation }) {
  const t = useTranslations('client.echange.envoiVente');
  const paiement = useTranslations('client.echange.paiement');
  const echange = useTranslations('client.echange');
  const messageErreur = useMessageErreur();
  const langue = useLocale();
  const [txid, setTxid] = useState('');
  const { reference, symbole, adresse, reseau, tiers, numeroMasque, montantTotal } = operation;
  const declaration = useActionOperation(() =>
    servicesOperation.declarer(reference, { txid: txid.trim() || undefined }),
  );
  const estRefuse = champRefuse(declaration.error, 'txid');
  if (!adresse || !reseau) return null;
  return (
    <DeuxColonnes>
      <Carte className="flex flex-col gap-5">
        <Etapes etape={2} total={3} nom={t('etape', { symbole })} />
        <EnTetePaiement operation={operation} titre={t('envoyezExactement')} delai={t('adresseValable')} />
        <div className="grid items-center gap-5 tablette:grid-cols-[auto_minmax(0,1fr)]">
          {/* Fond blanc dans les deux thèmes : un QR code clair sur fond sombre se lit mal. */}
          <div className="mx-auto w-fit rounded-lg border bg-white p-3">
            <QRCodeSVG value={adresse} size={160} level="M" title={t('qr')} role="img" />
          </div>
          <div className="flex min-w-0 flex-col gap-2.5">
            <p className="text-label text-text-2">{t('adresse', { reseau: reseau.code })}</p>
            <p className="rounded-md bg-surface-2 px-4 py-3 text-body-small font-semibold break-all">{adresse}</p>
            <div className="grid gap-2.5 tablette:grid-cols-2">
              <BoutonCopier texte={adresse} libelle={t('copierAdresse')} />
              <BoutonCopier texte={normaliserDecimal(montantTotal)} libelle={t('copierMontant')} />
            </div>
          </div>
        </div>
        <Bandeau ton="attention">{t('reseauUnique', { reseau: reseau.nom })}</Bandeau>
        <Champ
          libelle={t('txid')}
          icone={HashIcon}
          placeholder={t('txidExemple')}
          value={txid}
          onChange={({ target }) => setTxid(target.value)}
          autoComplete="off"
          spellCheck={false}
          maxLength={128}
          erreur={estRefuse ? t('txidInvalide') : undefined}
        />
        {declaration.error && !estRefuse && <Bandeau ton="erreur">{messageErreur(declaration.error)}</Bandeau>}
        <Actions>
          <Bouton chargement={declaration.isPending} onClick={() => declaration.mutate(undefined)}>
            {t('jaiEnvoye', { symbole })}
          </Bouton>
          <Annulation operation={operation} />
        </Actions>
      </Carte>
      <Carte>
        <h2 className="mb-1 text-h3">{t('votreVente')}</h2>
        <Lignes
          lignes={[
            { libelle: paiement('commande'), valeur: reference },
            { libelle: echange('vousVendez'), valeur: formaterAvecUnite(operation.montantCrypto, symbole, langue) },
            {
              libelle: echange('frais', {
                pourcentage: `${formaterDecimal(operation.pourcentageFrais, langue)}\u00a0%`,
              }),
              valeur: formaterAvecUnite(operation.montantFrais, operation.uniteFrais, langue),
            },
            {
              libelle: echange('vousRecevez'),
              valeur: formaterAvecUnite(operation.montantRecu, operation.uniteRecue, langue),
              forte: true,
            },
            {
              libelle: echange('recevoirSur'),
              valeur: [tiers, numeroMasque && insecable(numeroMasque)].filter(Boolean).join(' · '),
            },
          ]}
        />
        <div className="mt-5">
          <Suivi operation={operation} />
        </div>
      </Carte>
    </DeuxColonnes>
  );
}

/** Annuler se confirme : un client qui a déjà payé ne doit pas le faire. */
function Annulation({ operation: { type, reference, dateExpiration } }: { operation: DetailOperation }) {
  const t = useTranslations('client.echange.annulation');
  const format = useFormatter();
  const messageErreur = useMessageErreur();
  const [ouverte, setOuverte] = useState(false);
  const annulation = useActionOperation(() => servicesOperation.annuler(reference));
  const cle = type === 'vente' ? 'vente' : 'achat';
  return (
    <>
      <Bouton variante="contour" onClick={() => setOuverte(true)}>
        {t(`${cle}.bouton`)}
      </Bouton>
      <Feuille ouverte={ouverte} surFermeture={() => setOuverte(false)} titre={t(`${cle}.titre`)}>
        <div className="flex flex-col gap-3">
          <div className="mb-2 flex items-start gap-3">
            <WarningIcon className="size-6 shrink-0 text-warning" weight="fill" aria-hidden />
            <p className="text-body-small text-text-2">
              {t(`${cle}.texte`)}{' '}
              {dateExpiration &&
                t('expiration', { heure: format.dateTime(new Date(dateExpiration), { timeStyle: 'short' }) })}
            </p>
          </div>
          {annulation.error && <Bandeau ton="erreur">{messageErreur(annulation.error)}</Bandeau>}
          <Bouton onClick={() => setOuverte(false)}>{t(`${cle}.continuer`)}</Bouton>
          <Bouton variante="danger" chargement={annulation.isPending} onClick={() => annulation.mutate(undefined)}>
            {t(`${cle}.confirmer`)}
          </Bouton>
        </div>
      </Feuille>
    </>
  );
}
