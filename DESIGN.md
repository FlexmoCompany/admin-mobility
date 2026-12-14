---
name: "FlexMo Fuel Ops — Back-Office Design System"
description: "Système de design clair, dense et rigoureux pour le cockpit opérations carburant FlexMo / Mobility Pay en Côte d'Ivoire."
---

## Overview

FlexMo Fuel Ops (`admin-mobility`) est le cockpit desktop interne des équipes opérations et superadmin de FlexMo en Côte d'Ivoire. Il pilote du vrai argent (F CFA / XOF), des flux carburant TotalEnergies, des recharges Wave, des caisses agents terrain et l'expérience des chauffeurs Mobility Pay.

L'esthétique adopte un style **Corporate / Modern opérationnel** : surfaces blanches et gris ardoise très clairs, bordures nettes à faible contraste, typographie duale **Ubuntu** (titres et chiffres clés) + **Inter** (tableaux denses et contrôles), et une hiérarchie stricte entre l'espace **Opérations** (bleu marque `#3F6AF4`) et les leviers **Superadmin** (signal ambre/ardoise profond explicite, jamais décoratif).

---

## Colors

La palette reprend fidèlement les jetons produit **Mobility Pay** en mode **clair uniquement** :

- **Bleu marque (`brand-blue` `#3F6AF4`, hover `#4C77FF`, profond `#1B47C4`, soft `#F0F4FF`)** : identité FlexMo, actions principales, navigation active et liens métier.
- **Vert succès / bonus (`#10B981`, texte `#059669` / `#047857`, soft `#E7F8F1`)** : marges positives, pleins validés, bonus chauffeurs, caisses équilibrées.
- **Ambre alerte & gouvernance (`#D97706`, texte `#B45309`, soft `#FEF3C7`)** : écarts à surveiller, actions en attente, et périmètre réservé **Superadmin** (trésorerie, pénalités, publication de règles).
- **Rouge erreur / risque (`#DC2626`, texte `#B91C1C`, soft `#FEE2E2`)** : incidents d'allocation, suspensions, écritures bloquées ou actions destructrices.
- **Neutres ardoise (`#0F172A` → `#F8FAFC`)** : lisibilité maximale sous charge pour les listes longues et les montants XOF.

```yaml
colors:
  brand-blue: "#3F6AF4"
  brand-blue-hover: "#4C77FF"
  brand-blue-deep: "#1B47C4"
  brand-blue-soft: "#F0F4FF"
  brand-blue-disabled: "#B9C9FB"
  primary: "#1B47C4"
  on-primary: "#FFFFFF"
  primary-container: "#F0F4FF"
  on-primary-container: "#1B47C4"
  success: "#10B981"
  on-success: "#0F172A"
  success-text: "#047857"
  success-strong: "#059669"
  success-soft: "#E7F8F1"
  on-success-soft: "#047857"
  warning: "#D97706"
  on-warning: "#0F172A"
  warning-text: "#B45309"
  warning-soft: "#FEF3C7"
  on-warning-soft: "#B45309"
  error: "#DC2626"
  on-error: "#FFFFFF"
  error-text: "#B91C1C"
  error-soft: "#FEE2E2"
  on-error-soft: "#B91C1C"
  surface: "#FFFFFF"
  on-surface: "#0F172A"
  surface-canvas: "#F5F7FA"
  on-surface-canvas: "#0F172A"
  surface-subtle: "#F8FAFC"
  on-surface-subtle: "#334155"
  surface-segment: "#E9EEF5"
  on-surface-segment: "#334155"
  text-secondary: "#334155"
  text-muted: "#475569"
  text-caption: "#64748B"
  outline: "#CBD5E1"
  outline-subtle: "#E2E8F0"
  outline-soft: "#EAEFF5"
  outline-faint: "#F1F5F9"
  neutral-icon: "#94A3B8"
  superadmin-bg: "#0F172A"
  on-superadmin-bg: "#FFFFFF"
  superadmin-soft: "#FEF3C7"
  on-superadmin-soft: "#B45309"
```

---

## Typography

L'association **Ubuntu** (titres, en-têtes de section, montants KPI) et **Inter** (corps, tableaux, filtres, libellés) assure une lecture rapide des chiffres XOF et des listes denses. Tous les montants, compteurs et horodatages utilisent `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Ubuntu"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Ubuntu"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Ubuntu"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Ubuntu"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Ubuntu"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
```

---

## Layout & Spacing

L'application est **desktop-first** (`1280px+`) avec un shell persistant : une barre latérale gauche structurée par domaines métier (Pilotage, Opérations, Carburant, Finance, App Chauffeur, Paramètres, Administration) et une barre supérieure contextuelle sobre affichant l'identité FlexMo, le rôle actif (`Ops` ou `Superadmin`) et le profil connecté.

Le rythme repose sur une grille de **4px / 8px**. Les pages de listes et fiches utilisent un fond canvas `#F5F7FA` sur lequel reposent des cartes blanches `#FFFFFF` séparées par `16px` à `24px`.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 24px
```

---

## Elevation & Depth

**Bordures nettes et hiérarchie tonale** plutôt que des ombres portées lourdes :

- Le fond général `#F5F7FA` détache les surfaces de travail `#FFFFFF` bordées d'un trait fin `1px solid #E2E8F0`.
- Les en-têtes de tableaux et zones secondaires utilisent `#F8FAFC` avec séparateurs `#EAEFF5` ou `#F1F5F9`.
- Seuls les menus déroulants, popovers et modales de confirmation critique portent une ombre diffuse légère. Aucun effet glassmorphism ni flou d'arrière-plan.

---

## Shapes

Rayons maîtrisés et professionnels, adaptés à un outil financier et logistique :

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 10px
  lg: 12px
  xl: 16px
  full: 9999px
```

---

## Motion & Micro-interaction

Transitions courtes et sèches : `100ms` pour les survols de lignes de table, boutons et onglets ; `200ms` pour l'ouverture de tiroirs ou modales de confirmation. Aucune animation décorative ou boucle infinie.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

---

## Voice & Content Strategy

- **Ton** : français professionnel, direct, orienté terrain Côte d'Ivoire (Abidjan, Yopougon, Cocody, Koumassi, Marcory, Bouaké). Jamais de jargon startup ni d'anglais superflu.
- **Capitalisation** : phrase normale (majuscule initiale uniquement) sur les titres, boutons et colonnes.
- **Verbes d'action** : libellés précis (`Enregistrer l'allocation`, `Suspendre le conducteur`, `Publier la configuration`, `Confirmer le sweep`).
- **Monnaie & chiffres** : montants toujours en **F CFA** formatés `45 250 F` ou `12 450 000 F` avec `tabular-nums`, couleur sémantique uniquement quand le chiffre porte un sens métier (marge positive, écart, alerte).
- **Distinction Ops vs Superadmin** : les rubriques et actions réservées au rôle Superadmin portent systématiquement un badge `Superadmin` sobre (`#FEF3C7` / `#B45309` ou `#0F172A` / `#FFFFFF`) et sont visuellement isolées avant toute action irréversible.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
