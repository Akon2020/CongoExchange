'use client';

import {
  ChatCircleTextIcon,
  CheckCircleIcon,
  CoinsIcon,
  HashIcon,
  UploadSimpleIcon,
  UserCheckIcon,
  XCircleIcon,
} from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { champRefuse } from '@/components/client/echanger/cotation';
import { FormulaireMotif } from '@/components/configuration/EcranReglages';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { BoutonCopier } from '@/components/ui/BoutonCopier';
import { Champ } from '@/components/ui/Champ';
import { CaseACocher } from '@/components/ui/Controles';
import { DepotImage } from '@/components/ui/DepotImage';
import { Feuille } from '@/components/ui/Feuille';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { usePermissions, useProfilMembre } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useActionSuivi } from '@/hooks/useSuivi';
import { servicesOrdre, type Ordre, type Rejet } from '@/lib/api/services';
import { formaterMontant, insecable, normaliserDecimal } from '@/lib/format';
import { useCrypto, useFormaterNumero } from './elements';
import { FormulaireRejet, MOTIFS } from './FormulaireRejet';

type CodeControle = Ordre['controles'][number]['code'];
type Fenetre = 'precision' | 'rejet' | 'reprise';

const motifsDe = ({ type, viaPortefeuille }: Ordre) =>
  type === 'achat'
    ? MOTIFS[viaPortefeuille ? 'achat' : 'achatAdresse']
    : MOTIFS[viaPortefeuille ? 'ventePortefeuille' : 'vente'];

/** Contrôles et décision. Seul le responsable de l'ordre agit : deux personnes ne paient pas la même vente. */
export function TraitementOrdre({ ordre }: { ordre: Ordre }) {
  const t = useTranslations('admin.operations.ordres');
  const rejets = useTranslations('admin.operations.rejet');
  const messageErreur = useMessageErreur();
  const { agir } = usePermissions();
  const { data: moi } = useProfilMembre();
  const { reference, statut, type, assigneA, symbole, viaPortefeuille } = ordre;

  const estOuvert = statut === 'paiementDeclare' || statut === 'enVerification';
  const peutAgir = estOuvert && agir('ordres.valider');
  const estResponsable = peutAgir && assigneA !== null && assigneA.idMembre === moi?.idMembre;

  const [fenetre, setFenetre] = useState<Fenetre | null>(null);
  const fermer = () => setFenetre(null);
  // Sans saisie, le champ suit ce que le client a déclaré.
  const [idSaisi, setIdSaisi] = useState<string>();
  const [txidSaisi, setTxidSaisi] = useState<string>();
  const idTransaction = idSaisi ?? ((type === 'achat' && ordre.idTransaction) || '');
  const txid = txidSaisi ?? ((type === 'vente' && ordre.txid) || '');
  // Une case change aussitôt ; la réponse de l'API la confirme ou la rétablit.
  const [enCours, setEnCours] = useState<Partial<Record<CodeControle, boolean>>>({});

  const controle = useActionSuivi('ordre', reference, (choix: Partial<Record<CodeControle, boolean>>) =>
    servicesOrdre.cocher(reference, choix),
  );
  const prise = useActionSuivi(
    'ordre',
    reference,
    (reprendre: boolean) => servicesOrdre.prendreEnCharge(reference, reprendre),
    fermer,
  );
  const precision = useActionSuivi(
    'ordre',
    reference,
    (message: string) => servicesOrdre.demanderPrecision(reference, message),
    fermer,
  );
  const rejet = useActionSuivi('ordre', reference, (choix: Rejet) => servicesOrdre.rejeter(reference, choix), fermer);
  const validation = useActionSuivi('ordre', reference, () =>
    servicesOrdre.valider(reference, {
      idTransaction: idTransaction.trim() || undefined,
      txid: txid.trim() || undefined,
    }),
  );

  if (!estOuvert) return null;

  const estValide = ({ code, estValide: enBase }: Ordre['controles'][number]) => enCours[code] ?? enBase;
  const cocher = (code: CodeControle, valeur: boolean) => {
    const choix = { [code]: valeur };
    setEnCours((avant) => ({ ...avant, ...choix }));
    controle.mutate(choix, {
      onSettled: () => setEnCours((avant) => ({ ...avant, [code]: undefined })),
    });
  };

  const exigeTxid = !viaPortefeuille;
  const estComplet =
    ordre.controles.every(estValide) && idTransaction.trim() !== '' && (!exigeTxid || txid.trim() !== '');
  const refusId = champRefuse(validation.error, 'idTransaction');
  const refusTxid = champRefuse(validation.error, 'txid');
  const erreur = controle.error ?? (refusId || refusTxid ? null : validation.error) ?? (fenetre ? null : prise.error);
  const ouvrir = (choix: Fenetre) => {
    [precision, rejet, prise].forEach((action) => action.reset());
    setFenetre(choix);
  };

  const champTransaction = (
    <Champ
      libelle={t(type === 'achat' ? 'idPaiementRecu' : 'idPaiementEffectue')}
      icone={HashIcon}
      placeholder={t('idExemple')}
      value={idTransaction}
      onChange={({ target }) => setIdSaisi(target.value)}
      autoComplete="off"
      spellCheck={false}
      maxLength={60}
      erreur={refusId ? t('idInvalide') : undefined}
    />
  );
  const champTxid = exigeTxid && (
    <Champ
      libelle={t(type === 'achat' ? 'txidEnvoi' : 'txidReception')}
      icone={HashIcon}
      value={txid}
      onChange={({ target }) => setTxidSaisi(target.value)}
      autoComplete="off"
      spellCheck={false}
      maxLength={128}
      erreur={refusTxid ? t('txidInvalide') : undefined}
    />
  );

  return (
    <>
      <AExecuter ordre={ordre} estResponsable={estResponsable}>
        {estResponsable && (
          <>
            {champTransaction}
            {type === 'vente' ? <PreuvePaiement ordre={ordre} /> : champTxid}
            {type === 'vente' && champTxid}
          </>
        )}
      </AExecuter>
      <fieldset disabled={!estResponsable}>
        <legend className="mb-1 text-h3">{t('controles')}</legend>
        {ordre.controles.map((ligne) => (
          <CaseACocher
            key={ligne.code}
            ton="succes"
            checked={estValide(ligne)}
            onChange={({ target }) => cocher(ligne.code, target.checked)}
          >
            {ligne.libelle}
          </CaseACocher>
        ))}
      </fieldset>
      {erreur && <Bandeau ton="erreur">{messageErreur(erreur)}</Bandeau>}
      {peutAgir && !estResponsable && (
        <div className="flex flex-col gap-3">
          <Bandeau ton={assigneA ? 'attention' : 'information'}>
            {assigneA ? t('traitePar', { nom: assigneA.nom }) : t('libre')}
          </Bandeau>
          <div className="flex justify-end">
            <Bouton
              taille="compact"
              variante={assigneA ? 'contour' : 'principal'}
              chargement={prise.isPending}
              onClick={() => (assigneA ? ouvrir('reprise') : prise.mutate(false))}
            >
              <UserCheckIcon className="size-5" weight="bold" aria-hidden />
              {t(assigneA ? 'reprendre' : 'prendreEnCharge')}
            </Bouton>
          </div>
        </div>
      )}
      {estResponsable && (
        <div className="flex flex-col-reverse justify-end gap-3 tablette:flex-row tablette:flex-wrap">
          <Bouton variante="contour" taille="compact" onClick={() => ouvrir('precision')}>
            <ChatCircleTextIcon className="size-5" weight="bold" aria-hidden />
            {t('demanderPrecision')}
          </Bouton>
          <Bouton variante="danger" taille="compact" onClick={() => ouvrir('rejet')}>
            <XCircleIcon className="size-5" weight="bold" aria-hidden />
            {t('rejeter')}
          </Bouton>
          <Bouton
            taille="compact"
            disabled={!estComplet}
            chargement={validation.isPending}
            onClick={() => validation.mutate()}
          >
            <CheckCircleIcon className="size-5" weight="bold" aria-hidden />
            {type === 'vente' ? t('marquerPaye') : t(viaPortefeuille ? 'crediter' : 'marquerEnvoye', { symbole })}
          </Bouton>
        </div>
      )}
      <Feuille ouverte={fenetre === 'rejet'} surFermeture={fermer} titre={t('rejeterTitre', { reference })}>
        {fenetre === 'rejet' && (
          <FormulaireRejet
            motifs={motifsDe(ordre)}
            consequence={rejets('consequence')}
            enCours={rejet.isPending}
            erreur={rejet.error ? messageErreur(rejet.error) : undefined}
            surFermeture={fermer}
            surEnvoi={(choix) => rejet.mutate(choix)}
          />
        )}
      </Feuille>
      <Feuille ouverte={fenetre === 'precision'} surFermeture={fermer} titre={t('demanderPrecision')}>
        {fenetre === 'precision' && (
          <FormulaireMotif
            action={t('envoyerPrecision')}
            libelle={t('messageClient')}
            exemple={t('precisionExemple')}
            enCours={precision.isPending}
            erreur={precision.error ? messageErreur(precision.error) : undefined}
            surFermeture={fermer}
            surEnvoi={(message) => precision.mutate(message)}
          >
            <p className="text-body-small text-text-2">{t('precisionTexte')}</p>
          </FormulaireMotif>
        )}
      </Feuille>
      <Feuille ouverte={fenetre === 'reprise'} surFermeture={fermer} titre={t('reprendre')}>
        <div className="flex flex-col gap-4">
          {prise.error && <Bandeau ton="erreur">{messageErreur(prise.error)}</Bandeau>}
          <p className="text-body-small text-text-2">{t('repriseTexte', { nom: assigneA?.nom ?? '' })}</p>
          <Bouton chargement={prise.isPending} onClick={() => prise.mutate(true)}>
            {t('reprendre')}
          </Bouton>
        </div>
      </Feuille>
    </>
  );
}

function ACopier(props: { libelle: string; visuel: ReactNode; affichage: string; texte?: string; copier: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="text-label text-text-2">{props.libelle}</p>
      <div className="flex min-h-14 items-center gap-3 rounded-md bg-surface-2 py-1 pr-1 pl-4">
        {props.visuel}
        <p className="min-w-0 flex-1 text-body-small font-semibold wrap-anywhere">{props.affichage}</p>
        {props.texte && <BoutonCopier texte={props.texte} aria-label={props.copier} className="px-3" />}
      </div>
    </div>
  );
}

/** Paiement à faire au client pour une vente, envoi des cryptos pour un achat vers une adresse. */
function AExecuter({
  ordre,
  estResponsable,
  children,
}: {
  ordre: Ordre;
  estResponsable: boolean;
  children: ReactNode;
}) {
  const t = useTranslations('admin.operations.ordres');
  const langue = useLocale();
  const crypto = useCrypto();
  const formaterNumero = useFormaterNumero();
  const { type, viaPortefeuille, montantFiat, codeDevise, numero, numeroMasque, titulaire, operateur, adresse } = ordre;
  const visuelMontant = <CoinsIcon className="size-5 shrink-0 text-text-2" aria-hidden />;

  if (type === 'achat' && viaPortefeuille) return estResponsable ? <div className="grid gap-4">{children}</div> : null;
  return (
    <section>
      <h3 className="mb-3 text-h3">{t(type === 'vente' ? 'paiementAEffectuer' : 'envoiAEffectuer')}</h3>
      <div className="grid grid-cols-1 items-start gap-4 tablette:grid-cols-2">
        {type === 'vente' ? (
          <>
            <ACopier
              libelle={t('payerA')}
              visuel={operateur && <PastilleOperateur petite nom={operateur.nom} couleur={operateur.couleurMarque} />}
              // Le numéro complet attend un responsable, pour qu'un seul membre fasse le paiement.
              affichage={[
                estResponsable && numero ? formaterNumero(numero) : numeroMasque && insecable(numeroMasque),
                titulaire,
              ]
                .filter(Boolean)
                .join(' · ')}
              texte={estResponsable ? (numero ?? undefined) : undefined}
              copier={t('copierNumero')}
            />
            <ACopier
              libelle={t('montantExact')}
              visuel={visuelMontant}
              affichage={formaterMontant(montantFiat ?? '0', codeDevise ?? '', langue)}
              texte={normaliserDecimal(montantFiat ?? '0')}
              copier={t('copierMontant')}
            />
          </>
        ) : (
          <>
            <ACopier
              libelle={t('envoyerA', { reseau: ordre.reseau?.code ?? '' })}
              visuel={null}
              affichage={adresse ?? ''}
              texte={adresse ?? undefined}
              copier={t('copierAdresse')}
            />
            <ACopier
              libelle={t('montantExact')}
              visuel={visuelMontant}
              affichage={crypto(ordre.montantCrypto, ordre.symbole)}
              texte={normaliserDecimal(ordre.montantCrypto)}
              copier={t('copierMontant')}
            />
          </>
        )}
        {children}
      </div>
    </section>
  );
}

function PreuvePaiement({ ordre: { reference, preuvePresente } }: { ordre: Ordre }) {
  const t = useTranslations('admin.operations.ordres');
  const [recue, setRecue] = useState<{ nom: string; octets: number }>();
  const envoi = useActionSuivi('ordre', reference, (image: File) => servicesOrdre.joindrePreuve(reference, image));
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="text-label text-text-2">{t('preuvePaiement')}</p>
      <DepotImage
        compact
        libelle={t(preuvePresente ? 'remplacerCapture' : 'ajouterCapture')}
        invite={t('captureFacultative')}
        icone={UploadSimpleIcon}
        recue={recue}
        envoyer={async (image) => {
          await envoi.mutateAsync(image);
          return { nom: image.name, octets: image.size };
        }}
        surImage={setRecue}
      />
    </div>
  );
}
