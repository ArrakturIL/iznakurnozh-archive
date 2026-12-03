# Full design QA — Изнакурнож Archive

**Audit only. No application code, CSS, dependency manifest, settings or approved mockup changes.**

Observed 30 November 2026 (Asia/Jerusalem). Baseline: `main` commit `5fb6a76499ebff46e8e2f6ae40a7037b13ba9780` (merged PR #35). Production deployment `dpl_5sWE7P7HPyYNrnzP7RW15hueYJsm`; dedicated current-main Preview `dpl_B97aTSQi8MyhU8zpAzTaFCaTVqHZ` (READY, target Preview). The old README/STATUS deployment references are historical; this audit uses the verified deployed SHA, not their older release descriptions.

Production: https://iznakurnozh-archive.vercel.app · Preview: https://iznakurnozh-archive-5ojdw6vx8-nemo-3e05.vercel.app (Vercel Authentication remains enabled). A time-limited share link was used for inspection and is deliberately omitted. No authentication secrets are included.

## Summary

**32 findings: 2 Critical, 23 Major, 7 Minor.** Axe impact labels are reported separately; they are not the report severity scale.

1. AU01 — night-theme request button text is 2.70:1 contrast.
2. P01 — night-theme article case tab text is 2.53:1 contrast.
3. C02 — Edit has four incompatible visual forms across list, case and profile.
4. C01 — dense cabinet navigation and article titles are accent-coloured underlined mono links.
5. C04 — mobile status strip is 971px wide inside 343px.
6. C03 — New Material appears twice, or three times in the empty cabinet.
7. A02 — mobile search/filter panel alone is approximately 373px tall.
8. A01 — archive rubric tabs form a detached, dominant three-row button grid.
9. H01 — mobile header expands to three rows and 183px total height.
10. E02 — sticky editor toolbars obscure form content at the viewport bottom.

## Evidence storage

The [full screenshot set and measurements](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) are stored as the `full-design-qa-20261130` Actions artifact with 90-day retention, expiring 28 February 2027. The branch was rebuilt from main: only 30 selected Critical/Major crops and key overviews are committed, each ≤120 KB and total ≤3 MB. The original large screenshot commit is not an ancestor of this branch.

## Component inventory

The source inventory was started before browser measurement. Existing token palette and `design/mockup-v1/` artboards/canvas were read; approved mockups were not modified. The public artboards establish paper, filing cards, stamps, editorial serif, mono metadata and sign typography. Intentional editorial serif titles and stamps are retained in the proposal.

| Type | Existing implementations / pages | Assessment | Screenshot crop |
|---|---|---|---|
| Primary button | `.account-action`; `.terminal__btn`; `.request__btn`; archive form submit | Four unrelated families; request night contrast fails | [AU01](img/design/crop-AU01.webp), [A04](img/design/crop-A04.webp) |
| Secondary button | `.account-action--secondary`, viewer local buttons, media controls | Similar commands have different size/type/padding | [C02](img/design/crop-C02.webp), [P02](img/design/crop-P02.webp) |
| Ghost button | no named common component; `.cabinet-nav__logout`, `.media-panel__link`, clear search | Local text-button substitutes | [C01](img/design/crop-C01.webp) |
| Danger button | no common variant; hide/suspend/purge use ordinary actions | Missing visual role; confirmations do exist | [F01](img/design/crop-F01.webp) |
| Text links | `.account-inline-link`, `.about__link`, default anchors, card/title links | Dense cabinet links use accent and permanent underline | [C01](img/design/crop-C01.webp) |
| Tabs / folder tabs | archive rubric links, `.year-tabs__tab` legacy, `.cabinet-tabs__link`, `.cabinet-folders__tab` | Different models; status strip scrolls, public rubrics detach | [A01](img/design/crop-A01.webp), [C04](img/design/crop-C04.webp) |
| Chips / badges | `StatusChip` / `.cabinet-chip`, stamps, gallery number badges | Status component is already shared; preserve semantic text | [C01](img/design/crop-C01.webp) |
| Inputs / textarea | `.account-field__input`, `.field__control`, terminal input | Field borders need their own interactive token | [G02](img/design/crop-G02.webp) |
| Selects | sort, rubric, rights, role, audit type | Full judgement table below | [E03](img/design/crop-E03.webp) |
| Radios / switches | stamp ink/emblem choice groups, show-email switch | Visible labels and distinct selection useful; retain | [E02](img/design/crop-E02.webp) |
| File picker | `MediaEditor` upload label and hidden/overlaid input | Real browser upload locally staged in editor state | [editor with image — state-editor-images.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| Cards / panels | post-card, author-card, account-panel, profile-card, article-card, account-side | Approved visual vocabulary, excessive nesting in editor | [E01](img/design/crop-E01.webp) |
| Empty states | `.cabinet-empty`, account panels, bare paragraphs, archive zero results | Need a shared empty-state hierarchy | [F03 — crop-F03.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| Status / toast | inline role=status/alert, profile viewbar/savebar, upload progress | No shared presentation or field-error component | [E05](img/design/crop-E05.webp), [loading — state-loading.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |

### Per-action rendering map

**Bold actions have incompatible visual forms.** Size changes alone are permitted; tag changes for navigation versus command semantics are not themselves defects. The inconsistency is their styling. Repeated page variants with identical rendering are collapsed.

| Action | Rendering variants and locations | Decision |
|---|---|---|
| **Редактировать** | draft list: `a.account-inline-link`, 14px mono/accent/underline; published list: `button.account-inline-link.edit-inline-action`, 44px text button; case: `button.account-action--secondary`, 44px sign/ink; profile: filled `.account-action` | C02: one secondary Button visual |
| **Новый материал** | navigation: sidebar serif link or mobile mono folder link; list: filled `.account-action`; empty state: another filled action | C03: one entry per view |
| **Открыть на сайте / Моя страница** | article list/case: accent mono link; profile: outlined secondary action | C01/C02: common quiet navigation action |
| **Сохранить** | draft: secondary sign button; profile/page/role: filled sign button; user management overrides to 38px/12px; labels vary from specific to generic | G06/F02: common component, specific context label |
| **Отмена / Отменить правку** | profile and role: secondary button; dialogs: secondary button; edit cancellation: full secondary command; compact edit component omits cancel | Use common secondary/ghost cancellation; destructive discard remains confirmed |
| **Поиск** | homepage: gold terminal button «Искать»; archive: pale generic control «Найти» | A04: one SearchSubmit |
| **Приостановить / Скрыть материал** | secondary per-user suspension; filled primary confirmation; filled primary hide | F01: danger visual + existing confirmation |
| Выйти | `.cabinet-nav__logout`, accent underlined command; desktop small padding, mobile 44px | Common ghost Button, preserve command semantics |
| Отправить на проверку | `.account-action`, initially disabled until draft is saved | Preserve gating, use shared primary Button |
| Вернуть в черновик / Отозвать правку | compact text-button in list versus secondary full button on case/editor | C02/G06: common secondary Button sm/md |
| Предпросмотр | profile secondary button; page editor always-visible panel heading | Different functions: toggle versus panel title. Do not turn a heading into a button |
| Опубликовать / Удовлетворить / Отклонить | normal primary/secondary review commands | Common Button roles; distinguish destructive/rejection semantics where applicable |
| Удалить / Отменить правку | local media controls, confirmed edit discard and administrative purge | F01: shared danger style; retain necessary confirmation |
| Добавить / Вставить в текст / Свернуть | MediaEditor secondary upload label, secondary insertion button, local text close button | Common secondary/ghost variants, keep file-input label semantics |
| Закрыть / Назад / Далее | figure-viewer local buttons | P02: common secondary/ghost variants |

### Measured button styles

11 distinct (height, padding, size, family, weight) combinations across visible buttons and account actions. Multiline auto-height is included; it is not a separate proposed size token. Full measurements are linked below.

| Height px | Padding | Font px | Family / weight | Example views |
|---:|---|---:|---|---|
| 27.5 | `4px 0px` | 13px | "PT Mono" / 400 | appeals, audit, case, editor-empty, editor-filled, mine, mine-empty, page-editor, pages, profile, profile-edit, removals, review, review-list, summary, users |
| 38 | `6px 10px` | 12px | Oswald / 500 | users |
| 44 | `0px` | 14px | "PT Mono" / 400 | mine |
| 44 | `0px 14px` | 14px | "PT Mono" / 400 | archive, archive-filter, rubric |
| 44 | `0px 20px` | 15px | Oswald / 400 | 404, home |
| 44 | `0px 22px` | 15px | Oswald / 400 | removal |
| 44 | `10px 12px` | 13px | Oswald / 500 | profile-edit |
| 44 | `10px 18px` | 15px | Oswald / 500 | appeals, editor-empty, editor-filled, login, mine, mine-empty, page-editor, pages, profile, profile-edit, register, removals, review, review-list |
| 44 | `6px 10px` | 12px | "PT Mono" / 400 | 404, about, appeals, archive, archive-filter, article, article-gallery, audit, author, authors, case, editor-empty, editor-filled, home, login, mine, mine-empty, page-editor, pages, profile, profile-edit, register, removal, removals, review, review-list, rubric, summary, users |
| 44 | `8px` | 13px | "PT Mono" / 400 | appeals, audit, case, editor-empty, editor-filled, mine, mine-empty, page-editor, pages, profile, profile-edit, removals, review, review-list, summary, users |
| 44 | `8px 12px` | 13px | "PT Mono" / 400 | 404, about, appeals, archive, archive-filter, article, article-gallery, audit, author, authors, case, editor-empty, editor-filled, home, login, mine, mine-empty, page-editor, pages, profile, profile-edit, register, removal, removals, review, review-list, rubric, summary, users |

### Every select in the source

| Location / id | Options | Judgement |
|---|---|---|
| Archive `live-sort` | 2 directions | Unnecessary dropdown; visible segmented choices, A03 |
| Article editor `rubric` | 8 rubrics + prompt | Justified long list |
| Article case `case-rubric` | 8 rubrics + unclassified | Justified long list; reuse same Field |
| Editor `article-rights` | 3 choices + prompt | Use visible radio group, E03 |
| Users `role-*` | 1–3 assignable alternatives depending on current/actor role + prompt | Visible radios inside disclosure, F02 |
| Audit `audit-type` | dynamic distinct event types | Justified as the event vocabulary grows; for a tiny filtered set, visible chips are preferable |

## Findings by area

### Header

#### H01 — Major

**Scope:** all pages · 375/768 · both.

![H01 evidence](img/design/crop-H01.webp)

The header wraps into three visual rows at 375: brand y=16–56, navigation y=72–116, theme switch y=122–166; the bottom border is at y=182. At 768 the brand and navigation occupy separate rows. The reading area starts unnecessarily low and the right-aligned lamp makes the header look unbalanced.

**Rule:** 5 alignment; 6 responsiveness.

**Proposed fix:** Use a deliberate two-row mobile header: compact brand and theme control on the first row, four equal navigation items on the second. Preserve the 44px targets.

#### H02 — Minor

**Scope:** all pages · 768/1280 · both.

[H02 evidence — crop-H02.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832)

At 1280 the brand group, icon, navigation and lamp are mathematically centred within 0.01px, but the wordmark centre is 11.59px above the icon because of its subtitle. The owner's perceived skew is optical; there is no measured horizontal drift at this width.

**Rule:** 5 optical alignment.

**Proposed fix:** Retain the shared header component and adjust the wordmark/subtitle grouping deliberately; review optical balance rather than shifting the entire header.

### Archive and search

#### A01 — Major

**Scope:** /archive and /archive/r/history · 375/768/1280 · both.

![A01 evidence](img/design/crop-A01.webp)

Nine rubric controls occupy three rows at 375 and look like separate rectangular buttons. The active item has an ink underline, but the tabs are detached from the search/results sheet. Their visual weight competes with the page title.

**Rule:** 6 folder-tab proportions and attachment.

**Proposed fix:** Use a single FolderTab component with a continuous sheet edge, a foreground active tab and compact 40–44px targets. Wrap into a deliberate compact grid on mobile.

#### A02 — Major

**Scope:** /archive · 375 · both.

![A02 evidence](img/design/crop-A02.webp)

At 375 the filters occupy roughly y=527–900: about 373px for query, year, sort and submit. Together with the header and rubric tabs they push the first result below the initial 900px viewport.

**Rule:** 3 visual hierarchy; 5 spacing; 6 responsiveness.

**Proposed fix:** Use a compact SearchBar plus a small filter group. Put the year and sort controls together where space permits and reduce repeated panel padding.

#### A03 — Major

**Scope:** /archive · all widths · both.

![A03 evidence](img/design/crop-A03.webp)

Sort is a dropdown for a short fixed set. A few visible options can fit and the dropdown conceals the active alternatives.

**Rule:** 6 avoid unnecessary dropdowns.

**Proposed fix:** Use a small segmented sort control with the same mono labels as other filters; keep native select only for genuinely long lists.

#### A04 — Major

**Scope:** /archive · all widths · both.

![A04 evidence](img/design/crop-A04.webp)

The archive submit control «Найти» has a small, pale, browser-like appearance, while the homepage «Искать» uses a solid terminal button. The same search command has different component, casing, weight and visual priority.

**Rule:** 1 action inventory; 2 one action = one component.

**Proposed fix:** Provide SearchSubmit as a shared Button variant. A terminal colour context may change its token mapping, while size, typography and interaction states remain shared.

#### A05 — Minor

**Scope:** /archive cards · all widths · both.

[A05 evidence — crop-A05.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832)

Post excerpts use line-height:2 on a 16px font rather than the requested 1.5–1.7. The ruled-paper lines dominate the short excerpts and make cards much taller than their content needs.

**Rule:** 4 body leading; 8 meaningful decoration.

**Proposed fix:** Set excerpt leading to a shared body token around 1.6 and align the faint ruling to that rhythm. Preserve the card-index metaphor.

### Article page

#### P01 — Critical

**Scope:** article detail · all widths · dark.

![P01 evidence](img/design/crop-P01.webp)

The case tab uses #1f1d1a text on dark kraft #6b5a40: measured 2.53:1, below 4.5:1 at 15px. Axe reports serious color-contrast. The token-only contrast script does not include this rendered pair.

**Rule:** 3 contrast in both themes; 9 accessibility.

**Proposed fix:** Use --ink for tab text with a theme-aware surface, or an explicit high-contrast tab foreground/background pair. Add this pair to the proposed contrast coverage.

#### P02 — Major

**Scope:** article/gallery · all widths · both.

![P02 evidence](img/design/crop-P02.webp)

The article viewer has its own local buttons, while cabinet actions and the terminal use separate styles. Previous/next/close are not represented by a shared secondary/ghost button family.

**Rule:** 1 component inventory; 2 action consistency.

**Proposed fix:** Use Button secondary/ghost for viewer commands, with 44px mobile targets and common focus/disabled states. Preserve the native dialog and existing gallery behavior.

### Authors

#### U01 — Major

**Scope:** author dossier and profile preview · all widths · both.

![U01 evidence](img/design/crop-U01.webp)

Axe flags aria-prohibited-attr: .profile-stamp is a span carrying aria-label without an allowed semantic role. This repeats wherever the shared stamp appears.

**Rule:** 9 accessibility semantics.

**Proposed fix:** Expose a meaningful stamp as an image with an accessible name, or mark it decorative when the nearby author name already supplies the information.

### Cabinet: lists and case page

#### C01 — Major

**Scope:** /cabinet and article case · all widths · both, most intrusive in dark.

![C01 evidence](img/design/crop-C01.webp)

Titles, «Открыть на сайте», «Редактировать» and other dense actions use .account-inline-link: 14px PT Mono, --accent, permanent underline. Titles acquire the appearance of technical commands. The dark screenshot has accent links distributed through every article row.

**Rule:** 1 component roles; 3 anti-glare; 4 typography.

**Proposed fix:** Use an ink-coloured title TextLink in the body/heading role and quiet TextLink for navigation, underlining on hover/focus. Keep accent for meaningful warnings or a small number of primary cues.

### Cabinet: shared actions

#### C02 — Major

**Scope:** lists / case / profile · all widths · both.

![C02 evidence](img/design/crop-C02.webp)

«Редактировать» is an anchor .account-inline-link for drafts, a button .edit-inline-action styled as an underlined link for published list entries, a full secondary .account-action on the case page, and a filled primary button on the profile view. Only changing size would be allowed by the task.

**Rule:** 1 per-action map; 2 one action = one component.

**Proposed fix:** Use the same secondary Button visual for Edit everywhere, with sm/md size tokens. Preserve link semantics for navigation and button semantics for commands.

### Cabinet: lists

#### C03 — Major

**Scope:** /cabinet including empty state · all widths · both.

![C03 evidence](img/design/crop-C03.webp)

«Новый материал» appears in cabinet navigation and the page header. In the completely empty list the empty-state CTA introduces a third entry point to the same destination.

**Rule:** 2 no duplicated entry points.

**Proposed fix:** Keep one prominent NewMaterial action per screen. Make the empty state explain the next step without repeating the header button.

#### C04 — Major

**Scope:** /cabinet · 375 · both.

![C04 evidence](img/design/crop-C04.webp)

The status filter strip is 971px wide inside a 343px viewport. .cabinet-tabs explicitly sets nowrap and overflow-x:auto below 767px; several statuses and their counts are hidden offscreen.

**Rule:** 6 no horizontally scrolling filter rows.

**Proposed fix:** Wrap the filters into a compact grid or several aligned rows with consistent hit areas. Keep every status visible without a horizontal gesture.

#### C05 — Major

**Scope:** /cabinet · 375 · both.

![C05 evidence](img/design/crop-C05.webp)

Article-title links have a measured height of 15px, far below the task's 40px mobile target. Breadcrumb and footer links also have 15–19.2px boxes. The other row actions have 44px wrappers, producing inconsistent hit areas within the same card.

**Rule:** 6 touch targets; 2 size consistency.

**Proposed fix:** Give article title navigation a block target at least 40px tall and use a shared compact-link hit-area utility for dense mobile navigation.

### Cabinet: editor

#### E01 — Major

**Scope:** /cabinet/new · all widths · both.

![E01 evidence](img/design/crop-E01.webp)

The article editor layers the outer account panel, an important note, a bordered article-card, individual bordered fields, a bordered action bar, a dashed media panel and a separate dashed side card. Borders repeatedly compete for hierarchy.

**Rule:** 3 depth via borders; avoid nested boxes.

**Proposed fix:** Keep one EditorPanel and the meaningful article metadata grouping. Separate subordinate help and media sections with spacing or a single divider rather than another full container.

### Cabinet: editor and profile

#### E02 — Major

**Scope:** article editor at 1280; profile editor at 375 · both.

![E02 evidence](img/design/crop-E02.webp)

Sticky action bars are painted over form content at the viewport bottom. In the mobile profile full-page capture the Save/Cancel/Preview bar covers the middle of the first card, including the position field. The desktop article toolbar similarly floats across the top of the text area.

**Rule:** 5 spacing/alignment; 6 responsive use.

**Proposed fix:** Reserve a clear toolbar region and sufficient content clearance, or use a static action row at narrow widths. Validate focused fields remain fully visible during keyboard navigation.

### Cabinet: editor

#### E03 — Major

**Scope:** /cabinet/new · all widths · both.

![E03 evidence](img/design/crop-E03.webp)

«Основание для публикации» hides three meaningful rights choices inside a dropdown. These choices affect the author's understanding and all fit as visible options.

**Rule:** 6 select justification; 7 forms.

**Proposed fix:** Use a labelled radio group with short explanations. Retain the rubric select, which has eight categories and is justified.

#### E04 — Minor

**Scope:** /cabinet/new and profile · all widths · both.

[E04 evidence — crop-E04.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832)

The article form has required fields but only Source explicitly says optional. The profile introduction says all fields are optional while its slug input is required. The visible requirement language is inconsistent.

**Rule:** 7 required/optional clarity.

**Proposed fix:** Use one Field label convention and correct the profile introduction to explain the prefilled required address. Preserve optional profile content.

### Cabinet: editor and authentication

#### E05 — Major

**Scope:** failed save / wrong password · 1280 · light tested.

![E05 evidence](img/design/crop-E05.webp)

An injected 503 save failure is recoverable, but feedback appears only in the global action status. AuthFormEnhancer also discards the server's field identifier and places all validation errors in a form-level status instead of next to the field.

**Rule:** 7 local errors and recovery.

**Proposed fix:** Use FieldError linked with aria-describedby for field-specific failures, and FormStatus for network/global failures. Keep the draft intact and the retry action enabled.

### Cabinet: staff screens

#### F01 — Major

**Scope:** users / moderation / removals · all widths · both.

![F01 evidence](img/design/crop-F01.webp)

No shared danger button exists. «Скрыть материал» uses the normal filled primary action, while «Приостановить» uses a secondary action in the user table and a primary action in its confirmation dialog. Confirmation exists, but destructive styling is inconsistent.

**Rule:** 1 primary/secondary/ghost/danger inventory; 2 destructive actions.

**Proposed fix:** Introduce Button danger with a restrained theme-aware token and use it consistently for hiding, suspending and deleting. Retain confirmation dialogs and safe initial focus.

#### F02 — Major

**Scope:** /cabinet/users · all widths · both.

![F02 evidence](img/design/crop-F02.webp)

Role selection is hidden behind a disclosure and then another select with only a few assignable roles. It repeats a full form for each user and uses the generic «Сохранить» label.

**Rule:** 6 short selects; 2 specific verbs.

**Proposed fix:** Use a compact role radio group inside the existing disclosure and label its command «Сохранить роль». Keep permission restrictions and confirmation behavior.

#### F03 — Minor

**Scope:** empty queues and lists · all widths · both.

[F03 evidence — crop-F03.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832)

Empty-state markup and density vary by screen: .cabinet-empty with a title/CTA on My Materials, plain paragraphs or account panels on staff pages, and access-denied panels with default headings. Equivalent states lack a common hierarchy.

**Rule:** 1 empty-state inventory; 2 consistency.

**Proposed fix:** Provide EmptyState with title, short explanation and optional single action. Keep AccessDenied as a separate semantic state with the same panel spacing.

#### F04 — Major

**Scope:** /cabinet/pages · all widths · both.

![F04 evidence](img/design/crop-F04.webp)

The page list renders navigation to editors as secondary account-action buttons in a plain list, while article editing uses inline text, primary buttons and secondary buttons elsewhere. There is no shared editable-list row.

**Rule:** 1 action inventory; 2 Edit consistency.

**Proposed fix:** Use a common editable row with an ink title link and the same secondary Edit control used for articles and profile.

### Auth pages and removal

#### AU01 — Critical

**Scope:** /about and /removal · all widths · dark.

![AU01 evidence](img/design/crop-AU01.webp)

The request submit button has #fbf7ee text on #a58bd6: measured 2.70:1 at 15px. Axe reports serious color-contrast in both deployed environments. The light text remains hardcoded while --stamp changes for night mode.

**Rule:** 3 contrast ≥4.5:1; 9 accessibility.

**Proposed fix:** Use an ink-on-stamp pair that passes in both themes, or use the shared primary Button tokens. Cover the actual button pair in contrast checks.

### Auth pages

#### AU02 — Major

**Scope:** /register · all widths · both.

![AU02 evidence](img/design/crop-AU02.webp)

The live registration screen still discusses future configuration («доступна только в разрешённой конфигурации») and says staff roles will be defined in the server. The email hint promises account recovery although password recovery is documented as unavailable.

**Rule:** 7 plain recoverable forms; 8 meaningful content.

**Proposed fix:** Replace prototype/configuration text with current user-facing instructions and an accurate explanation of email use. Do not promise an unavailable recovery flow.

### Global tokens

#### G01 — Major

**Scope:** post-card focus · all widths · dark.

![G01 evidence](img/design/crop-G01.webp)

Post-card focus uses hardcoded #2f5d8a rather than --color-focus. It contrasts at 2.65:1 with --bg and 2.40:1 with --surface in dark mode, below the task's 3:1 UI threshold, despite the correct dark focus token existing.

**Rule:** 3 UI contrast; 9 visible focus.

**Proposed fix:** Use --color-focus on every interactive component. Check the ring against both neighbouring surfaces in each theme.

### Global tokens and forms

#### G02 — Major

**Scope:** account/editor inputs · all widths · both.

![G02 evidence](img/design/crop-G02.webp)

Field borders use --line on --surface: 1.47:1 in light mode and 1.31:1 in dark mode. Decorative separators may be quiet, but the same token is being used for essential field boundaries, making fields difficult to distinguish.

**Rule:** 3 UI contrast ≥3:1; 7 field clarity.

**Proposed fix:** Separate decorative --line from an interactive --control-border token that reaches 3:1 on its surrounding surface. Keep decorative card dividers subtle.

### Global tokens

#### G03 — Minor

**Scope:** styles across all areas · all widths · both.

[G03 evidence — crop-G03.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832)

Spacing is not governed by a shared scale. Static CSS contains 10px (109 occurrences), 6px (75), 14px (64), 18px (40), 22px (35), plus 1/2/3/5/7/9/26/30/34px in spacing declarations. Counts include duplicated legacy rules, not that many distinct visible defects.

**Rule:** 5 4/8px spacing rhythm.

**Proposed fix:** Define a small spacing scale from the existing 4/8px rhythm and migrate components deliberately. Exempt thin borders and purposeful stamp rotations; do not mechanically round every value.

### Global tokens and typography

#### G04 — Major

**Scope:** all pages · all widths · both.

![G04 evidence](img/design/crop-G04.webp)

Font roles and scales are declared locally in many selectors. Dense cabinet titles use mono links, prominent public headings use serif, signs use Oswald, and multiple near-identical 12/13/14/15px labels coexist. The measured typography inventory below exceeds the requested small scale.

**Rule:** 4 small scale and consistent roles.

**Proposed fix:** Define shared display/section/body/meta/control type roles with a short size scale, while explicitly retaining the approved serif editorial titles and decorative Ruslan wordmark.

### Global component architecture

#### G05 — Minor

**Scope:** public styles · all widths · both.

[G05 evidence — crop-G05.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832)

Public page CSS files repeat whole header, terminal, card and tab rules. More-specific shared header selectors currently win, but each page carries its own competing copy of the same components.

**Rule:** 1 one component per role; 2 consistency.

**Proposed fix:** Move shared visual roles into their existing component styles and leave page styles responsible for layout. Treat this as a separately scoped implementation task.

### Global interaction

#### G06 — Minor

**Scope:** new/editor/viewer/staff controls · all widths · both.

[G06 evidence — crop-G06.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832)

The site has no explicit shared sm/md/lg size system: account-action defaults to 44px, staff user actions override to 38px, compact inline actions use 44px, ordinary links use font-line boxes, and viewer/media buttons add their own sizing.

**Rule:** 2 named size steps; 6 touch sizes.

**Proposed fix:** Create Button sm/md and a compact TextLink target utility. Keep the mobile hit area at least 40px even where the visual button is compact.

## Measurements and checks

### Coverage

354 valid page × role × width × theme observations; each has a screenshot and axe output. Widths: 375 / 768 / 1280. Themes: light / dark. Retry/error responses are excluded from the visual and axe totals. Expected access-denied screens remain included as role evidence.

Production was read-only. Test users, author/profile, article states, a removal request, an appeal and an audit entry were created only in the verified isolated `iznakurnozh-preview-test` database. Moderator/admin fixture accounts were added there. The schema permits one superuser, so the owner role was inspected via a short-lived test session on the existing Preview superuser, without creating a second owner or changing its password/role. No Production accounts, sessions or content were written.

| Environment / role / view | Frames | HTTP statuses | Screenshots |
|---|---:|---|---|
| preview / admin / appeals | 6 | 200 | [375 day — preview-admin-appeals-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / admin / audit | 6 | 200 | [375 day — preview-admin-audit-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / admin / page-editor | 6 | 200 | [375 day — preview-admin-page-editor-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / admin / pages | 6 | 200 | [375 day — preview-admin-pages-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / admin / removals | 6 | 200 | [375 day — preview-admin-removals-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / admin / review | 6 | 200 | [375 day — preview-admin-review-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / admin / review-list | 6 | 200 | [375 day — preview-admin-review-list-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / admin / summary | 6 | 200 | [375 day — preview-admin-summary-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / admin / users | 6 | 200 | [375 day — preview-admin-users-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / guest / 404 | 6 | 404 | [375 day — preview-guest-404-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / guest / about | 6 | 200 | [375 day — preview-guest-about-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / guest / archive | 6 | 200 | [375 day — preview-guest-archive-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / guest / archive-filter | 6 | 200 | [375 day — preview-guest-archive-filter-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / guest / article | 6 | 404 | [375 day — preview-guest-article-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / guest / article-gallery | 6 | 200 | [375 day — preview-guest-article-gallery-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / guest / author | 6 | 200 | [375 day — preview-guest-author-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / guest / authors | 6 | 200 | [375 day — preview-guest-authors-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / guest / home | 6 | 200 | [375 day — preview-guest-home-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / guest / login | 6 | 200 | [375 day — preview-guest-login-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / guest / register | 6 | 200 | [375 day — preview-guest-register-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / guest / removal | 6 | 200 | [375 day — preview-guest-removal-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / guest / rubric | 6 | 200 | [375 day — preview-guest-rubric-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / moderator / appeals | 6 | 200 | [375 day — preview-moderator-appeals-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / moderator / audit | 6 | 200 | [375 day — preview-moderator-audit-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / moderator / page-editor | 6 | 403 | [375 day — preview-moderator-page-editor-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / moderator / pages | 6 | 403 | [375 day — preview-moderator-pages-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / moderator / removals | 6 | 200 | [375 day — preview-moderator-removals-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / moderator / review | 6 | 200 | [375 day — preview-moderator-review-375-dark.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / moderator / review-list | 6 | 200 | [375 day — preview-moderator-review-list-375-dark.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / moderator / summary | 6 | 200 | [375 day — preview-moderator-summary-768-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / moderator / users | 6 | 200 | [375 day — preview-moderator-users-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / superuser / appeals | 6 | 200 | [375 day — preview-superuser-appeals-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / superuser / audit | 6 | 200 | [375 day — preview-superuser-audit-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / superuser / page-editor | 6 | 200 | [375 day — preview-superuser-page-editor-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / superuser / pages | 6 | 200 | [375 day — preview-superuser-pages-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / superuser / removals | 6 | 200 | [375 day — preview-superuser-removals-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / superuser / review | 6 | 200 | [375 day — preview-superuser-review-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / superuser / review-list | 6 | 200 | [375 day — preview-superuser-review-list-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / superuser / summary | 6 | 200 | [375 day — preview-superuser-summary-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / superuser / users | 6 | 200 | [375 day](img/design/preview-superuser-users-375-light.webp) |
| preview / user / case | 6 | 200 | [375 day — preview-user-case-768-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / user / editor-empty | 6 | 200 | [375 day — preview-user-editor-empty-768-dark.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / user / editor-filled | 6 | 200 | [375 day — preview-user-editor-filled-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / user / mine | 6 | 200 | [375 day — preview-user-mine-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / user / mine-empty | 6 | 200 | [375 day — preview-user-mine-empty-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / user / profile | 6 | 200 | [375 day — preview-user-profile-375-dark.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| preview / user / profile-edit | 6 | 200 | [375 day — preview-user-profile-edit-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| production / guest / 404 | 6 | 404 | [375 day — production-guest-404-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| production / guest / about | 6 | 200 | [375 day — production-guest-about-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| production / guest / archive | 6 | 200 | [375 day](img/design/production-guest-archive-375-light.webp) |
| production / guest / archive-filter | 6 | 200 | [375 day — production-guest-archive-filter-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| production / guest / article | 6 | 200 | [375 day — production-guest-article-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| production / guest / author | 6 | 200 | [375 day — production-guest-author-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| production / guest / authors | 6 | 200 | [375 day — production-guest-authors-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| production / guest / home | 6 | 200 | [375 day — production-guest-home-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| production / guest / login | 6 | 200 | [375 day — production-guest-login-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| production / guest / register | 6 | 200 | [375 day — production-guest-register-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| production / guest / removal | 6 | 200 | [375 day — production-guest-removal-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |
| production / guest / rubric | 6 | 200 | [375 day — production-guest-rubric-375-light.webp](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46517210791/artifacts/15424978832) |

Full reproducible numeric evidence: [measurements JSON](2026-12-design-qa-measurements.json.gz). Each record contains the actual image filename, header rectangles, overflow measurement, interactive element geometry/styles, typography combinations and axe nodes. No credentials or storage-state files are committed.

### Header offsets

| Width | Brand centre y | Nav centre y | Lamp centre y | Nav minus brand | Interpretation |
|---:|---:|---:|---:|---:|---|
| 375 | 36.00 | 119.00 | 144.00 | +83.00px | separate wrapped rows |
| 768 | 51.79 | 121.58 | 121.58 | +69.79px | separate wrapped rows |
| 1280 | 51.79 | 51.78 | 51.78 | -0.01px | shared group centring is correct |

### Contrast

`npm run check:contrast` ran successfully: all 22 configured pairs passed. This does not imply all rendered controls pass.

| Rendered pair | Ratio | Result |
|---|---:|---|
| Night request: #fbf7ee / #a58bd6 | 2.70:1 | Fail normal text; AU01 |
| Night case tab: #1f1d1a / #6b5a40 | 2.53:1 | Fail normal text; P01 |
| Hardcoded focus #2f5d8a / night bg #121614 | 2.65:1 | Below requested UI threshold; G01 |
| Hardcoded focus #2f5d8a / night surface #1b201d | 2.40:1 | Below requested UI threshold; G01 |
| Light line #d9cdb5 / surface #fbf7ee | 1.47:1 | Too weak when used as essential field boundary; G02 |
| Night line #2e3530 / surface #1b201d | 1.31:1 | Too weak when used as essential field boundary; G02 |

Ratios independently calculated from sRGB relative luminance using `(Lmax + .05) / (Lmin + .05)`. Decorative separators are not automatically WCAG failures. Text and essential interactive boundaries are assessed separately.

### Axe results

| Rule / impact | Frame occurrences | Unique finding |
|---|---:|---|
| aria-prohibited-attr / serious | 30 | U01 |
| color-contrast / serious | 30 | AU01 + P01 |

Critical-impact axe rules: 0. Serious findings are not silently converted into report Critical severity; only the two demonstrated legibility failures receive that report severity.

### Typography / spacing / accents

101 distinct measured family/size/weight/line-height combinations. Responsive sizes and legitimate editorial roles are included, so this number is an inventory, not a demand to reduce every role to six styles.

<details><summary>Measured type combinations</summary>

| Family | Size | Weight | Line-height |
|---|---:|---:|---:|
| "PT Mono", ui-monospace, monospace | 11px | 400 | 16.5px |
| "PT Mono", ui-monospace, monospace | 11px | 400 | 17.6px |
| "PT Mono", ui-monospace, monospace | 11px | 400 | normal |
| "PT Mono", ui-monospace, monospace | 12px | 400 | 12px |
| "PT Mono", ui-monospace, monospace | 12px | 400 | 15.6px |
| "PT Mono", ui-monospace, monospace | 12px | 400 | 16.8px |
| "PT Mono", ui-monospace, monospace | 12px | 400 | 18px |
| "PT Mono", ui-monospace, monospace | 12px | 400 | 19.2px |
| "PT Mono", ui-monospace, monospace | 12px | 400 | normal |
| "PT Mono", ui-monospace, monospace | 13px | 400 | 15.6px |
| "PT Mono", ui-monospace, monospace | 13px | 400 | 18.2px |
| "PT Mono", ui-monospace, monospace | 13px | 400 | 19.5px |
| "PT Mono", ui-monospace, monospace | 13px | 400 | 20.8px |
| "PT Mono", ui-monospace, monospace | 13px | 400 | 22.1px |
| "PT Mono", ui-monospace, monospace | 13px | 400 | normal |
| "PT Mono", ui-monospace, monospace | 13px | 700 | 18.2px |
| "PT Mono", ui-monospace, monospace | 14px | 400 | 16.8px |
| "PT Mono", ui-monospace, monospace | 14px | 400 | 21px |
| "PT Mono", ui-monospace, monospace | 14px | 400 | 22.4px |
| "PT Mono", ui-monospace, monospace | 14px | 400 | normal |
| "PT Mono", ui-monospace, monospace | 14px | 600 | 16.8px |
| "PT Mono", ui-monospace, monospace | 15px | 400 | 22.5px |
| "PT Mono", ui-monospace, monospace | 15px | 400 | 24px |
| "PT Mono", ui-monospace, monospace | 16px | 400 | 24px |
| "PT Mono", ui-monospace, monospace | 16px | 400 | 25.6px |
| "PT Serif", Georgia, serif | 13px | 400 | normal |
| "PT Serif", Georgia, serif | 14px | 400 | 18.2px |
| "PT Serif", Georgia, serif | 14px | 400 | 21px |
| "PT Serif", Georgia, serif | 15px | 400 | 21px |
| "PT Serif", Georgia, serif | 15px | 400 | 22.5px |
| "PT Serif", Georgia, serif | 15px | 400 | 23.25px |
| "PT Serif", Georgia, serif | 15px | 400 | 25.5px |
| "PT Serif", Georgia, serif | 15px | 600 | 22.5px |
| "PT Serif", Georgia, serif | 15px | 600 | normal |
| "PT Serif", Georgia, serif | 15px | 700 | 21px |
| "PT Serif", Georgia, serif | 16px | 400 | 24px |
| "PT Serif", Georgia, serif | 16px | 400 | 25.6px |
| "PT Serif", Georgia, serif | 16px | 400 | 26.4px |
| "PT Serif", Georgia, serif | 16px | 400 | 28.8px |
| "PT Serif", Georgia, serif | 16px | 400 | 32px |
| "PT Serif", Georgia, serif | 16px | 400 | normal |
| "PT Serif", Georgia, serif | 16px | 600 | 24px |
| "PT Serif", Georgia, serif | 16px | 700 | 25.6px |
| "PT Serif", Georgia, serif | 17px | 400 | 27.2px |
| "PT Serif", Georgia, serif | 17px | 400 | 28.05px |
| "PT Serif", Georgia, serif | 18.72px | 700 | 29.952px |
| "PT Serif", Georgia, serif | 18px | 400 | 28.8px |
| "PT Serif", Georgia, serif | 18px | 400 | 29.7px |
| "PT Serif", Georgia, serif | 19px | 400 | 30.4px |
| "PT Serif", Georgia, serif | 19px | 400 | 31.35px |
| "PT Serif", Georgia, serif | 21px | 700 | 33.6px |
| "PT Serif", Georgia, serif | 22px | 700 | 28.6px |
| "PT Serif", Georgia, serif | 24px | 700 | 27.6px |
| "PT Serif", Georgia, serif | 24px | 700 | 38.4px |
| "PT Serif", Georgia, serif | 26px | 700 | 29.9px |
| "PT Serif", Georgia, serif | 28px | 700 | 33.6px |
| "PT Serif", Georgia, serif | 30.72px | 700 | 35.328px |
| "PT Serif", Georgia, serif | 32px | 700 | 36.8px |
| "PT Serif", Georgia, serif | 36px | 700 | 41.4px |
| "PT Serif", Georgia, serif | 40px | 700 | 46px |
| "PT Serif", Georgia, serif | 40px | 700 | 48px |
| "PT Serif", Georgia, serif | 44px | 700 | 50.6px |
| "Ruslan Display", Oswald, serif | 22px | 400 | 28.6px |
| "Ruslan Display", Oswald, serif | 28px | 400 | 36.4px |
| Oswald, "Arial Narrow", sans-serif | 12px | 400 | 16.8px |
| Oswald, "Arial Narrow", sans-serif | 12px | 400 | 19.2px |
| Oswald, "Arial Narrow", sans-serif | 12px | 500 | 15.6px |
| Oswald, "Arial Narrow", sans-serif | 13.6px | 500 | normal |
| Oswald, "Arial Narrow", sans-serif | 13px | 500 | 14.3px |
| Oswald, "Arial Narrow", sans-serif | 13px | 500 | 16.9px |
| Oswald, "Arial Narrow", sans-serif | 13px | 600 | 15.6px |
| Oswald, "Arial Narrow", sans-serif | 14px | 400 | 19.6px |
| Oswald, "Arial Narrow", sans-serif | 14px | 400 | 22.4px |
| Oswald, "Arial Narrow", sans-serif | 15px | 400 | 24px |
| Oswald, "Arial Narrow", sans-serif | 15px | 500 | 19.5px |
| Oswald, "Arial Narrow", sans-serif | 18px | 500 | 26.1px |
| Oswald, "Arial Narrow", sans-serif | 18px | 500 | normal |
| Oswald, "Arial Narrow", sans-serif | 19.04px | 500 | normal |
| Oswald, "Arial Narrow", sans-serif | 20px | 500 | 25px |
| Oswald, "Arial Narrow", sans-serif | 20px | 500 | normal |
| Oswald, "Arial Narrow", sans-serif | 20px | 600 | 32px |
| Oswald, "Arial Narrow", sans-serif | 20px | 700 | 32px |
| Oswald, "Arial Narrow", sans-serif | 21px | 500 | normal |
| Oswald, "Arial Narrow", sans-serif | 22px | 500 | 35.2px |
| Oswald, "Arial Narrow", sans-serif | 22px | 500 | normal |
| Oswald, "Arial Narrow", sans-serif | 23.04px | 500 | normal |
| Oswald, "Arial Narrow", sans-serif | 23px | 500 | 29.9px |
| Oswald, "Arial Narrow", sans-serif | 24px | 500 | normal |
| Oswald, "Arial Narrow", sans-serif | 24px | 600 | 24px |
| Oswald, "Arial Narrow", sans-serif | 26.25px | 500 | 29.925px |
| Oswald, "Arial Narrow", sans-serif | 26px | 500 | 41.6px |
| Oswald, "Arial Narrow", sans-serif | 27px | 500 | 32.4px |
| Oswald, "Arial Narrow", sans-serif | 28px | 500 | 44.8px |
| Oswald, "Arial Narrow", sans-serif | 32px | 500 | 38.4px |
| Oswald, "Arial Narrow", sans-serif | 32px | 500 | 51.2px |
| Oswald, "Arial Narrow", sans-serif | 32px | 500 | normal |
| Oswald, "Arial Narrow", sans-serif | 34px | 500 | 54.4px |
| Oswald, "Arial Narrow", sans-serif | 38.4px | 500 | 46.08px |
| Oswald, "Arial Narrow", sans-serif | 38px | 500 | 45.6px |
| Oswald, "Arial Narrow", sans-serif | 44px | 500 | 70.4px |
| Oswald, "Arial Narrow", sans-serif | 46px | 500 | 55.2px |

</details>

Off-scale spacing literals found in `src/styles/*.css` and component CSS: **1, 2, 3, 5, 6, 7, 9, 10, 14, 18, 22, 26, 30, 34px**. Static duplicate counts: 10px ×109, 6px ×75, 14px ×64, 18px ×40, 22px ×35. Border widths/rotations are not counted as spacing defects.

No claim is made that the accent fills more than 10% of any screenshot: the failure is repeated ordinary-text/link use, not measured large solid colour area. The following counts use rendered interactive foreground RGB, rather than a subjective pixel-area estimate.

| View / width / theme | Accent interactive elements | Permanent-underlined accent elements |
|---|---:|---:|
| production / guest / archive | 0 | 0 |
| preview / guest / archive | 0 | 0 |
| preview / user / mine | 13 | 13 |
| preview / user / profile | 1 | 1 |
| preview / user / editor-empty | 1 | 1 |
| preview / user / case | 1 | 1 |
| preview / superuser / review | 2 | 2 |
| preview / superuser / users | 5 | 1 |

### Responsive and state checks

Page-level overflow: 0 observed failures of `document.documentElement.scrollWidth <= innerWidth`. Internal horizontal scrolling is a separate problem: the My Materials status strip is explicitly confirmed at 971/343px. Table wrappers retain overflow-x:auto in source; no unsupported claim is made that every wrapper overflowed.

Native radio/checkbox boxes can be smaller than 40px while their clickable wrapping labels are larger. The small-target findings concern measured anchors and real button targets, not the 13px radio glyph alone.

Wrong password returned HTTP 401 with readable feedback. Save failure was injected as HTTP 503 on Preview to avoid changing real content. The local form retained its values and showed a retry message. A staged image was added to the unsaved editor without publishing it. Loading/disabled and light/dark field-focus captures are included. The removal dialog opened with focus on Cancel, Escape closed it, and focus returned to Hide Material. Reduced-motion check on the Preview homepage found no running animations.

## Proposed unified component set

All colours derive from the existing palette; no new visual language or unapproved redesign. Token names below are proposals, not implemented code.

| Component | Short specification |
|---|---|
| Button primary / secondary / ghost / danger | sm visual 36–40px with ≥40px mobile hit area; md 44px. Common 8px/16px or 12px/16px padding, Oswald control role 14/16px, one casing convention. Primary ink/bg, secondary ink border, ghost ink text; danger uses tested accent mapping. One primary per view. |
| ActionLink | Link semantics for navigation, with the same approved Button visual when it is the same action; no ad hoc per-page design. |
| TextLink | Ink foreground in dense UI, no persistent accent underline; underline/marker on hover/focus. Comfortable hit area where used as standalone action. |
| FolderTab | 40–44px target, mono/label 13–14px, small kraft cap attached to a continuous sheet border. Active tab in foreground; wrap or compact grid, never sideways strip. |
| SegmentedControl | Visible short mutually-exclusive sort/status choices, 40–44px targets, ink active state. |
| Chip / StatusChip | Reuse existing StatusChip; mono 12px, 4px/8px padding, textual status always present. |
| Card / EditorPanel | One surface, one subtle meaningful border, 16/24px spacing. Avoid wrapping every explanatory section in another panel. |
| Field / SelectField / RadioGroup / SwitchField | Mono label 12/14px, serif body input 16px, 44–48px control; dedicated border token ≥3:1 when essential. Required/optional text, FieldHint and FieldError linked with IDs. |
| FormStatus / LoadingStatus | Common inline location next to the relevant action; polite status except urgent errors. Keep values on failure, show specific next action. |
| EmptyState / AccessDenied | Shared hierarchy and spacing; distinct messages for no content, no results and missing permissions. Optional single CTA. |
| Dialog / Viewer | Reuse native dialog, safe initial focus, focus trap/restoration, common Button controls. 44px mobile controls. |
| EditorToolbar | Stable non-obscuring action region with content clearance and responsive layout. Share among article/profile/page editors. |
| Type / spacing tokens | Roles: brand, display, section, editorial title, body, meta, control. Short size scale; 4/8px spacing rhythm; --color-focus everywhere. |

## What is already good

- Paper/kraft/ink palette, self-hosted PT Serif/PT Mono/Oswald/Ruslan, hut and stamp identity create a coherent archival setting.
- Base text and muted token contrast pass in both themes. Keep these colours; fix the local combinations.
- StatusChip is reused and includes textual state. Mobile tables become readable cards.
- Measured valid pages have no page-wide horizontal overflow. Header/nav primary touch targets are 44px.
- Profile stamp selection already exposes visible options rather than another dropdown.
- Native dialog focus restoration and reduced-motion support worked in the tested states. Keep them.

## Unknowns and limits

- Browser: Chromium 158 via the temporary audit runtime and Playwright; no claim of Safari/Firefox or real Android keyboard testing. The repository dependency manifest was unchanged.
- Initial high-throughput navigation encountered empty HTTP 429 responses; these were excluded and the run resumed with fewer concurrent pages and one navigation per view. They are not counted as product accessibility defects.
- Synthetic article IDs used for private fixture states are not public UUID routes; the synthetic public article URL returns the product unavailable/404 state. Actual public article/gallery rendering is assessed with existing UUID pages in both environments.
- Live loading is intentionally delayed and save failure intentionally injected; this proves UI handling, not the cause or frequency of real network failures.
- Hover/focus examples, modal trap/restore and reduced-motion are sampled interaction checks, not a claim that every focusable element on every role was manually traversed. Source and axe checks broaden coverage.
- Some staff pages correctly restrict the moderator role. Those frames document the access-denied presentation, not a missing permission defect.
- Preview fixtures and short-lived sessions are identifiable by the design-qa prefix. No pre-existing Preview content was deleted and no Production data was written. Session values expire and are omitted.
- No broad UI repair, migration, release, merge, permanent check installation or Production settings change was performed.

## Proposal and out of scope

Fix the two night-theme contrast failures first. Then agree the shared component contract, remove duplicated/scrolling controls, compact header/search/tabs and apply the contract throughout cabinet actions. Keep implementation in a separate owner-selected task. A permanent visual/action inventory check could be proposed later; temporary audit scripts are not committed or merged here.
