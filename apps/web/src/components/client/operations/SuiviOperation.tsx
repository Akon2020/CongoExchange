'use client';

import { ArrowsClockwiseIcon, HourglassMediumIcon, ShieldCheckIcon, WhatsappLogoIcon } from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Actions, Resultat } from '@/components/client/echanger/elements';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, LienBouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { useParametresPublics } from '@/hooks/useDonnees';
import type { DetailOperation } from '@/lib/api/services';
import { formaterAvecUnite } from '@/lib/format';
import { lirePrecision } from './etapes';
import { DeclarationPaiement } from './Paiement';
import { Suivi } from './Suivi';
import { lienWhatsapp } from './textes';

const ICONES = { achat: ShieldCheckIcon, vente: ArrowsClockwiseIcon };

/** Opération que l'équipe ou le réseau traite : où elle en est, et ce qui suit. */
export function SuiviOperation({ operation }: { operation: DetailOperation }) {
  const t = useTranslations('client.operations.enCours');
  const langue = useLocale();
  const { data: parametres } = useParametresPublics();
  const { type, symbole, tiers, viaPortefeuille, confirmations, confirmationsRequises } = operation;
  const delai = parametres?.['retraits.delaiAnnonce'];
  const whatsapp = lienWhatsapp(parametres);
  const cas =
    type === 'vente' && viaPortefeuille
      ? 'ventePortefeuille'
      : type === 'retrait' && typeof delai === 'string' && delai
        ? 'retraitDelai'
        : type;
  const estAchat = type === 'achat';
  const valeurs = {
    symbole,
    tiers: tiers ?? '',
    delai: typeof delai === 'string' ? delai : '',
    paye: formaterAvecUnite(operation.montantTotal, operation.codeDevise ?? symbole, langue),
    recu: formaterAvecUnite(operation.montantRecu, operation.uniteRecue, langue),
  };
  return (
    <Carte>
      <Resultat
        icone={(ICONES as Partial<Record<typeof type, typeof HourglassMediumIcon>>)[type] ?? HourglassMediumIcon}
        ton="information"
        titre={t(`${cas}.titre`, valeurs)}
        texte={t(`${cas}.texte`, valeurs)}
      >
        <div className="flex flex-col gap-6">
          <Complement operation={operation} />
          {confirmations !== null && confirmationsRequises !== null && (
            <Confirmations nombre={confirmations} requises={confirmationsRequises} />
          )}
          <div>
            <Suivi operation={operation} />
          </div>
          <Actions>
            <LienBouton href={estAchat ? '/tableau-de-bord' : '/portefeuille'} variante="secondaire">
              {t(estAchat ? 'tableauDeBord' : 'portefeuille')}
            </LienBouton>
            {whatsapp && (
              <LienBouton href={whatsapp} target="_blank" rel="noreferrer" variante="contour">
                <WhatsappLogoIcon className="size-5" aria-hidden />
                {t('assistance')}
              </LienBouton>
            )}
          </Actions>
        </div>
      </Resultat>
    </Carte>
  );
}

function Confirmations({ nombre, requises }: { nombre: number; requises: number }) {
  const t = useTranslations('client.operations');
  const atteintes = Math.min(nombre, requises);
  return (
    <div>
      <p aria-hidden className="mb-2 flex justify-between text-caption">
        {t('detail.confirmations')}
        <span>{t('enCours.confirmations', { nombre, requises })}</span>
      </p>
      <progress
        max={requises}
        value={atteintes}
        aria-label={t('detail.confirmations')}
        aria-valuetext={t('enCours.confirmations', { nombre, requises })}
        className="block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-surface-3 [&::-moz-progress-bar]:bg-info [&::-webkit-progress-bar]:bg-surface-3 [&::-webkit-progress-value]:bg-info"
      />
    </div>
  );
}

/** Message de l'équipe, et ce que le client peut encore fournir. */
function Complement({ operation }: { operation: DetailOperation }) {
  const t = useTranslations('client.operations.enCours');
  const [ouverte, setOuverte] = useState(false);
  const { type, statut, paiement, txid, viaPortefeuille } = operation;
  const precision = lirePrecision(operation);
  const estOuverte = statut === 'paiementDeclare' || statut === 'enVerification';
  const peutCompleter = estOuverte && (type === 'achat' || (type === 'vente' && !viaPortefeuille));
  const estComplete = type === 'achat' ? Boolean(paiement?.idTransaction && paiement.preuveEnvoyee) : Boolean(txid);
  if (!precision && (!peutCompleter || estComplete)) return null;
  return (
    <div className="flex flex-col gap-3">
      {precision && (
        <Bandeau ton="attention">
          <strong className="block font-semibold">{t('precision')}</strong>
          <span className="whitespace-pre-line">{precision}</span>
        </Bandeau>
      )}
      {peutCompleter && (
        <>
          <Bouton variante={precision ? 'principal' : 'secondaire'} onClick={() => setOuverte(true)}>
            {t(type === 'achat' ? 'completerAchat' : 'completerVente')}
          </Bouton>
          <DeclarationPaiement operation={operation} ouverte={ouverte} surFermeture={() => setOuverte(false)} />
        </>
      )}
    </div>
  );
}
