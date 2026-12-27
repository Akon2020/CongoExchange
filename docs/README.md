# Documentation de Congo Exchange

| Dossier | Contenu | Dans Git |
| --- | --- | --- |
| `design/00-branding` | Planches d'identité visuelle (palette, typographie, logo, fondations), symbole simplifié en SVG | Oui |
| `design/02-design-system` | Planches des composants, états, interactions et règles ; tokens (`tokens/tokens.json`, `tokens/theme.ts`) | Oui |
| `design/03-ecrans-mobile` | 107 écrans Android, en clair et en sombre (PNG 1236 x 2745) | Index et planches de contrôle seulement |
| `design/04-ecrans-web` | 116 écrans web en 3 formats (bureau 1440, tablette 768, mobile 390) et 2 thèmes | Index et planches de contrôle seulement |
| `design/_archives` | Aperçus et exemples des premières phases | Non |
| `design/INDEX.md` | Liste des écrans mobiles | Oui |
| `base-de-donnees` | Schéma MySQL de référence (`.sql`) et sa description table par table (`.docx`) | Oui |
| `references` | Captures du site actuel (audit, données floutées), inspirations, logo d'origine | Non |

## Maquettes hors Git

Les PNG des écrans (environ 420 Mo) ne sont pas versionnés pour garder le dépôt léger. Ils sont conservés dans les mêmes dossiers sur le poste du propriétaire et doivent être partagés avec l'équipe par un espace de stockage commun (à définir). Les planches de contrôle (`_planches-contact`) suffisent pour se repérer ; pour coder un écran, ouvrir le PNG en taille réelle.

## Règle

Les maquettes validées sont la référence : aucune fonctionnalité n'est codée sans maquette (voir `CLAUDE.md`, principe « L'interface avant le code »).
