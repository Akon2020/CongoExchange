'use client';

import { EnvelopeSimpleIcon, PhoneIcon, ShoppingCartIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte, LigneListe } from '@/components/ui/Carte';
import { Champ } from '@/components/ui/Champ';
import { BoutonRadio, CaseACocher, Interrupteur, Puce, Segments } from '@/components/ui/Controles';
import { EtiquetteStatut, STATUTS_OPERATION, type StatutOperation } from '@/components/ui/EtiquetteStatut';
import { Progression, Squelette, SuiviEtapes } from '@/components/ui/Etats';

function Bloc({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="mb-7">
      <h2 className="mb-3 text-label text-text-2">{titre}</h2>
      {children}
    </section>
  );
}

const statuts = Object.keys(STATUTS_OPERATION) as StatutOperation[];

export function Galerie() {
  return (
    <>
      <Bloc titre="Boutons">
        <div className="grid grid-cols-2 gap-2.5">
          <Bouton className="col-span-2">Continuer</Bouton>
          <Bouton variante="secondaire">Annuler</Bouton>
          <Bouton variante="contour">Voir les frais</Bouton>
          <Bouton variante="danger">Supprimer</Bouton>
          <Bouton disabled>Désactivé</Bouton>
          <Bouton chargement>Envoi...</Bouton>
          <Bouton taille="compact">Payer</Bouton>
        </div>
      </Bloc>
      <Bloc titre="Champs">
        <div className="flex flex-col gap-4">
          <Champ libelle="Adresse email" icone={EnvelopeSimpleIcon} placeholder="Adresse email" />
          <Champ libelle="Champ valide" icone={EnvelopeSimpleIcon} defaultValue="client@exemple.com" valide />
          <Champ
            libelle="Champ en erreur"
            icone={EnvelopeSimpleIcon}
            defaultValue="client@exemple"
            erreur="Adresse email incomplète."
          />
          <Champ libelle="Champ désactivé" icone={PhoneIcon} defaultValue="+243 000 000 000" disabled />
        </div>
      </Bloc>
      <Bloc titre="Onglets, puces et contrôles">
        <Segments
          libelle="Type d'opération"
          name="type"
          valeurInitiale="achat"
          options={[
            { valeur: 'achat', libelle: 'Acheter' },
            { valeur: 'vente', libelle: 'Vendre' },
          ]}
        />
        <div className="my-3 flex gap-2">
          <Puce active>Populaires</Puce>
          <Puce>Favoris</Puce>
        </div>
        <Interrupteur defaultChecked>Notifications par email</Interrupteur>
        <Interrupteur>Notifications par SMS</Interrupteur>
        <CaseACocher defaultChecked>Rester connecté</CaseACocher>
        <BoutonRadio name="choix" defaultChecked>
          Premier choix
        </BoutonRadio>
        <BoutonRadio name="choix">Second choix</BoutonRadio>
      </Bloc>
      <Bloc titre="Statuts d'opération">
        <div className="flex flex-wrap gap-2">
          {statuts.map((statut) => (
            <EtiquetteStatut key={statut} statut={statut} />
          ))}
        </div>
      </Bloc>
      <Bloc titre="Lignes de liste">
        <Carte>
          <ul>
            <LigneListe
              visuel={
                <span className="grid size-10 place-items-center rounded-sm bg-surface-2">
                  <ShoppingCartIcon className="size-5" aria-hidden />
                </span>
              }
              titre="Achat USDT"
              detail="Airtel Money"
              fin={<EtiquetteStatut statut="enVerification" />}
            />
          </ul>
        </Carte>
      </Bloc>
      <Bloc titre="Bandeaux">
        <div className="flex flex-col gap-2.5">
          <Bandeau>Le taux est garanti.</Bandeau>
          <Bandeau ton="attention">Réseau Tron (TRC20) uniquement.</Bandeau>
          <Bandeau ton="erreur">Code incorrect.</Bandeau>
          <Bandeau ton="succes">Dépôt confirmé et crédité.</Bandeau>
          <Bandeau ton="neutre">Indisponible hors connexion.</Bandeau>
        </div>
      </Bloc>
      <Bloc titre="Suivi, progression et chargement">
        <Carte className="mb-4">
          <SuiviEtapes
            etapes={[
              { titre: 'Ordre créé', detail: '09:10', etat: 'faite' },
              { titre: 'Vérification du paiement', detail: 'En cours', etat: 'enCours' },
              { titre: 'Envoi des USDT', etat: 'aVenir' },
            ]}
          />
        </Carte>
        <Progression etape={2} total={3} libelle="Étape 2 sur 3" nomEtape="Adresse" />
        <Carte className="mt-4 flex items-center gap-3">
          <Squelette className="size-10" />
          <div className="flex flex-1 flex-col gap-2">
            <Squelette className="h-3 w-3/5" />
            <Squelette className="h-2.5 w-2/5" />
          </div>
        </Carte>
      </Bloc>
    </>
  );
}
