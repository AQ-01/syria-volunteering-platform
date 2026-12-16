# Design System Extraction (Phase 1)

**Required source (spec §2):** Figma community file `1556004909481885106` — "Syrian Design System - Syria"
<https://www.figma.com/community/file/1556004909481885106/syrian-design-system-syria>

## What was attempted

1. Direct fetch of the Figma community page — the page is a JavaScript application; the fetched document contains no token data.
2. Figma REST API variable extraction is not possible here: reading file *variables* requires a Figma access token (and the Variables REST API on applicable plans). No token is available in this environment, and inventing one is not an option.

## Tokens used instead (same design system lineage)

The implementation consumes only CSS variables in `src/styles/design-tokens.css`, exposed to Tailwind as `syria-*` aliases in `tailwind.config.ts`. Values are the published **Syrian visual identity** tokens that the community design system is built on:

| Token | Value | Source |
| :--- | :--- | :--- |
| `--syria-forest-main` | `#054239` | Syrian Visual Identity — Primary forest green |
| `--syria-forest-dark` / `--syria-forest-deepest` | `#002623` / `#042623` | Identity implementation palette (ministry sites) |
| `--syria-forest-light` | `#428177` | Identity teal accent |
| `--syria-wheat-main` / muted / cream | `#B9A779` / `#988561` / `#EDEBE0` | Identity gold & wheat |
| `--syria-umber-base` | `#6B1F2A` | Identity burgundy accent |
| `--syria-flag-green` / red / black | `#007A3D` / `#CE1126` / `#141414` | Constitutional flag colours (Art. 6, 2025) |
| Surfaces/text | `#FDFBF7` canvas, `#FFFFFF` card, `#161616` ink, `#3D3A3B` secondary, `#E5E0D8` border | Identity surface tokens; contrast verified AA for body text |
| Typography | itf Qomra Arabic when licensed; **IBM Plex Sans Arabic** self-hosted via `next/font` as fallback | Identity specifies Qomra with IBM Plex Sans Arabic as the free fallback |
| Spacing | 4pt grid (`--space-1…12`, `--space-gutter`) | Design-system spacing steps of 4/8 |
| Radii/elevation | `6 / 10 / 16px`; two shadow levels | Compact government-service scale |

## To re-sync from Figma when a token is available

Export Variables (Dev Mode / API) from file `1556004909481885106` and replace the `:root` values in `src/styles/design-tokens.css` 1:1 — no component changes are needed because components reference variables/`syria-*` Tailwind aliases only, never raw hex values. Keep the semantic aliases (`--syria-surface-*`, `--syria-text-*`) stable across the swap.

**RTL rule used throughout:** logical properties only (`ms-*/me-*/ps-*/pe-*/start-*/end-*`, `text-start`, `[dir]`), so switching `ar ↔ en` flips layout without component edits.
