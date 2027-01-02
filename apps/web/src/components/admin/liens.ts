import {
  ArrowUUpLeftIcon,
  ArticleIcon,
  BankIcon,
  BugIcon,
  ChartBarIcon,
  ChartLineIcon,
  ClockCounterClockwiseIcon,
  CoinsIcon,
  DeviceMobileIcon,
  ArrowLineDownIcon,
  EnvelopeSimpleIcon,
  FadersIcon,
  FingerprintIcon,
  FunnelIcon,
  GearSixIcon,
  GiftIcon,
  GitPullRequestIcon,
  GlobeHemisphereWestIcon,
  HeadsetIcon,
  HeartbeatIcon,
  IdentificationCardIcon,
  ListChecksIcon,
  ListMagnifyingGlassIcon,
  MegaphoneIcon,
  PaperPlaneTiltIcon,
  PercentIcon,
  PulseIcon,
  QueueIcon,
  ShieldWarningIcon,
  SirenIcon,
  SlidersHorizontalIcon,
  TreeStructureIcon,
  ArrowLineUpIcon,
  UserGearIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react/ssr';

/** `permission` : code qui rend la page visible, en lecture ou en accès complet. */
export const GROUPES_ADMIN = [
  {
    cle: 'operations',
    icone: ListChecksIcon,
    liens: [
      {
        cle: 'fileValidation',
        href: '/admin/operations/file-de-validation',
        icone: ListChecksIcon,
        permission: 'ordres.voir',
      },
      {
        cle: 'depots',
        href: '/admin/operations/depots',
        icone: ArrowLineDownIcon,
        permission: 'depots.voir',
      },
      {
        cle: 'retraits',
        href: '/admin/operations/retraits',
        icone: ArrowLineUpIcon,
        permission: 'retraits.voir',
      },
      {
        cle: 'transferts',
        href: '/admin/operations/transferts',
        icone: PaperPlaneTiltIcon,
        permission: 'envois.voir',
      },
      {
        cle: 'litiges',
        href: '/admin/operations/litiges',
        icone: ArrowUUpLeftIcon,
        permission: 'litiges.voir',
      },
    ],
  },
  {
    cle: 'clients',
    icone: UsersThreeIcon,
    liens: [
      {
        cle: 'utilisateurs',
        href: '/admin/clients/utilisateurs',
        icone: UsersThreeIcon,
        permission: 'clients.voir',
      },
      {
        cle: 'kyc',
        href: '/admin/clients/verifications',
        icone: IdentificationCardIcon,
        permission: 'kyc.voir',
      },
      {
        cle: 'support',
        href: '/admin/clients/support',
        icone: HeadsetIcon,
        permission: 'support.voir',
      },
    ],
  },
  {
    cle: 'finance',
    icone: BankIcon,
    liens: [
      {
        cle: 'moyensPaiement',
        href: '/admin/finance/moyens-de-paiement',
        icone: BankIcon,
        permission: 'finance.reserves',
      },
      {
        cle: 'rapprochement',
        href: '/admin/finance/rapprochement',
        icone: GitPullRequestIcon,
        permission: 'finance.rapprochement',
      },
      {
        cle: 'rapports',
        href: '/admin/finance/rapports',
        icone: ChartBarIcon,
        permission: 'rapports.voir',
      },
    ],
  },
  {
    cle: 'croissance',
    icone: MegaphoneIcon,
    liens: [
      {
        cle: 'parrainage',
        href: '/admin/croissance/parrainage',
        icone: GiftIcon,
        permission: 'croissance.parrainage',
      },
      {
        cle: 'annonces',
        href: '/admin/croissance/annonces',
        icone: MegaphoneIcon,
        permission: 'croissance.annonces',
      },
      {
        cle: 'contenus',
        href: '/admin/croissance/contenus',
        icone: ArticleIcon,
        permission: 'croissance.contenus',
      },
    ],
  },
  {
    cle: 'configuration',
    icone: SlidersHorizontalIcon,
    liens: [
      {
        cle: 'tauxFrais',
        href: '/admin/configuration/taux-et-frais',
        icone: PercentIcon,
        permission: 'configuration.voir',
      },
      {
        cle: 'reglesLimites',
        href: '/admin/configuration/regles-et-limites',
        icone: FadersIcon,
        permission: 'configuration.voir',
      },
      {
        cle: 'paysOperateurs',
        href: '/admin/configuration/pays-et-operateurs',
        icone: GlobeHemisphereWestIcon,
        permission: 'configuration.voir',
      },
      {
        cle: 'cryptosReseaux',
        href: '/admin/configuration/cryptos-et-reseaux',
        icone: CoinsIcon,
        permission: 'configuration.voir',
      },
      {
        cle: 'parametresGeneraux',
        href: '/admin/configuration/parametres-generaux',
        icone: GearSixIcon,
        permission: 'configuration.voir',
      },
      {
        cle: 'modelesMessages',
        href: '/admin/configuration/modeles-de-messages',
        icone: EnvelopeSimpleIcon,
        permission: 'croissance.modeles',
      },
      {
        cle: 'modifications',
        href: '/admin/configuration/modifications',
        icone: ClockCounterClockwiseIcon,
        permission: 'configuration.voir',
      },
    ],
  },
  {
    cle: 'supervision',
    icone: PulseIcon,
    liens: [
      {
        cle: 'sante',
        href: '/admin/supervision/sante',
        icone: HeartbeatIcon,
        permission: 'supervision.voir',
      },
      {
        cle: 'metriques',
        href: '/admin/supervision/metriques',
        icone: ChartLineIcon,
        permission: 'supervision.voir',
      },
      {
        cle: 'journaux',
        href: '/admin/supervision/journaux',
        icone: ListMagnifyingGlassIcon,
        permission: 'supervision.voir',
      },
      {
        cle: 'traces',
        href: '/admin/supervision/traces',
        icone: TreeStructureIcon,
        permission: 'supervision.voir',
      },
      {
        cle: 'erreurs',
        href: '/admin/supervision/erreurs',
        icone: BugIcon,
        permission: 'supervision.voir',
      },
      {
        cle: 'alertes',
        href: '/admin/supervision/alertes',
        icone: SirenIcon,
        permission: 'supervision.voir',
      },
      {
        cle: 'taches',
        href: '/admin/supervision/taches',
        icone: QueueIcon,
        permission: 'supervision.voir',
      },
      {
        cle: 'securite',
        href: '/admin/supervision/securite',
        icone: ShieldWarningIcon,
        permission: 'supervision.voir',
      },
      {
        cle: 'analytique',
        href: '/admin/supervision/analytique',
        icone: FunnelIcon,
        permission: 'supervision.voir',
      },
      {
        cle: 'versions',
        href: '/admin/supervision/versions',
        icone: DeviceMobileIcon,
        permission: 'supervision.voir',
      },
    ],
  },
  {
    cle: 'administration',
    icone: UserGearIcon,
    liens: [
      {
        cle: 'equipe',
        href: '/admin/administration/equipe',
        icone: UserGearIcon,
        permission: 'equipe.voir',
      },
      {
        cle: 'audit',
        href: '/admin/administration/audit',
        icone: FingerprintIcon,
        permission: 'audit.voir',
      },
    ],
  },
] as const;

export type CleGroupe = (typeof GROUPES_ADMIN)[number]['cle'];
export type CleLien = (typeof GROUPES_ADMIN)[number]['liens'][number]['cle'];
