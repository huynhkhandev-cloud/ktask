# Ktask Asset Prompts

Prompts for image-generation tools. Use the **style block** at the start of every prompt, then the asset prompt, then the **negative block**. Generate logos and icons as concepts, then redraw the chosen one as clean SVG by hand: image models do not produce production vectors or reliable lettering.

## Brand direction

Name: **Ktask**. Personality: precise, calm, fast. Visual language: Swiss editorial grid meets engineering drawing: flat geometric shapes, strong alignment, generous negative space, one hot orange accent on cool neutrals.

| Role | Hex |
|------|-----|
| Accent | #FF4B0B |
| Accent strong | #E63F00 |
| Accent soft | #FFF1EB |
| Ink | #111827 |
| Slate | #64748B |
| Line | #E2E8F0 |
| Canvas | #F3F5F9 |
| Dark canvas | #0F141D |
| Dark accent | #FF6A1A |
| Success / Info / Warning | #10B981 / #3B82F6 / #F59E0B |

## Style block

> Brand "Ktask", a project management product. Swiss editorial, flat geometric vector style, crisp edges, consistent 2px strokes with rounded joins, 8pt grid alignment, one accent color #FF4B0B with ink #111827, slate #64748B and light neutrals #F3F5F9, generous negative space, subtle depth from layered flat planes.

## Negative block

> No 3D render, no glassmorphism, no gradient blobs, no neon, no photorealism, no stock-photo people, no random text or fake letters, no watermark, no drop shadows, no clutter, no imitation of existing product logos.

## 1. Logo

| File | Size | Prompt |
|------|------|--------|
| `logo-mark.svg` | square | A mark for "Ktask": the letter K built from three modular task blocks, the lower diagonal turning into a check stroke. Solid orange on white, readable at 16px, balanced on a square grid. Show 4 variations in a 2x2 sheet. |
| `logo-horizontal.svg` | 4:1 | The chosen mark beside the wordmark "Ktask" in a geometric grotesque, medium weight, tight tracking, optical alignment, ink on white. |
| `logo-horizontal-dark.svg` | 4:1 | Same lockup, wordmark #F8FAFC and mark #FF6A1A on #0F141D. |
| `logo-mono.svg` | square | Single-color version of the mark, pure ink, no tints. |

## 2. App and browser icons

| File | Size | Prompt |
|------|------|--------|
| `favicon.svg`, `favicon-32.png` | 32 | The mark simplified to two shapes, orange, transparent background, maximum legibility. |
| `apple-touch-icon.png` | 180 | White mark centered on solid #FF4B0B, 20% padding, no rounded corners (the system adds them). |
| `icon-192.png`, `icon-512.png` | 192, 512 | Same, with safe area for maskable icons. |

## 3. Social and email

| File | Size | Prompt |
|------|------|--------|
| `og-image.png` | 1200x630 | Left: empty space reserved for headline text. Right: an angled composition of a kanban board made of flat cards, one card in orange moving between columns. Canvas #F3F5F9. |
| `email-header.png` | 1200x240 | Thin geometric band of aligned task blocks fading to white, orange used once, no text. |

## 4. Sign-in and onboarding

| File | Size | Prompt |
|------|------|--------|
| `auth-panel.png` | 1200x1600 | Tall editorial composition of overlapping planes: board columns, a sprint timeline and a burndown line, drawn like an engineering plan, dark canvas #0F141D with orange highlights, calm lower third for a caption. |
| `onboarding-workspace.svg` | 4:3 | A desk-sized floor plan where rooms are projects and one orange door is open: creating a workspace. |
| `onboarding-project.svg` | 4:3 | Blank blueprint with three columns being drawn: creating the first project. |
| `onboarding-invite.svg` | 4:3 | Abstract circular avatars connecting to a shared board. |

## 5. Empty states

All 480x360, transparent background, one focal object, at most 3 colors plus neutrals. Prefix each with the style block.

| File | Prompt |
|------|--------|
| `empty-projects.svg` | An open folder with a single blank card rising from it. |
| `empty-board.svg` | Three empty columns with one dashed placeholder card. |
| `empty-backlog.svg` | A neat stack of outlined rows with the top row orange. |
| `empty-my-tasks.svg` | A cleared checklist with one large check mark. |
| `empty-notifications.svg` | A resting bell with no signal lines. |
| `empty-search.svg` | A magnifier over an empty grid. |
| `empty-wiki.svg` | An open book with blank ruled pages and a pencil. |
| `empty-tests.svg` | A laboratory flask drawn with geometric lines, three unfilled check boxes. |
| `empty-metrics.svg` | Axes with a dashed line waiting for data. |
| `empty-queries.svg` | Filter funnel built from stacked bars. |
| `empty-retro.svg` | Three blank sticky notes in a row. |
| `empty-attachments.svg` | A paperclip beside a dashed drop area. |

## 6. System pages

| File | Prompt |
|------|--------|
| `error-404.svg` | A card that slipped off its column and rests outside the grid. |
| `error-403.svg` | A closed geometric gate with a small orange key beside it. |
| `error-500.svg` | A timeline with one broken link being repaired. |
| `offline.svg` | An unplugged cable drawn as two aligned segments. |

## 7. Product icons

Use `lucide` for general interface icons. Custom set only for domain concepts, 24x24, 2px stroke, one file each:

> Icon set on a 24px grid, 2px rounded stroke, no fills, consistent optical weight, shown as a sheet: epic (stacked flag), story (bookmark), task (check square), bug (beetle), priority critical (double chevron up), high (chevron up), medium (two bars), low (chevron down), sprint (looping arrow), retro (circular arrows with a dot), test run (flask with play), key result (target with tick).

Type colors in code: Epic violet, Story success, Task info, Bug red. Priority never relies on color alone.

## 8. Avatars and covers

| Asset | Approach |
|-------|----------|
| User avatar fallback | Generate in code: initials on a color picked by hashing the user id. |
| Project icon presets (12) | "Set of 12 square geometric emblems, each a different arrangement of circle, square and triangle, two colors each from the brand palette, consistent padding." |

## Delivery rules

- SVG for logo, icons, illustrations; optimise with SVGO; illustrations under 30 KB.
- Raster as WebP or AVIF with PNG fallback; give explicit width and height.
- Illustrations are decorative (`alt=""`); meaningful ones get descriptive alt text.
- Check every asset on light and dark canvas.
- Store sources in `app/src/assets/brand/`, `.../illustrations/`, `.../icons/`; public icons in `app/public/`.
- Review generated marks for similarity to existing trademarks before adopting.
