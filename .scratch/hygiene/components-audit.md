# Renderer component hygiene audit

Worktree `jarvis-discord-2`, branch `feat/discord-2`, 2026-10-27. Read-only: no code was changed.
Scope: `apps/atelier/src/renderer/src` (components). Colour tokens are covered by another audit. Section 6 also covers French across all of `apps/atelier/src` and `scripts/`.

Every number below comes from a script, not an estimate. The scripts are in this folder:
- `graph.mjs`: import graph from `main.tsx`, unreachable files, unused exports. It writes `reach.json`.
- `sym.mjs`: exports used only by dead files or by the gallery. Run it from this folder, after `graph.mjs`.
- `metrics.mjs`: raw buttons, long classNames, arbitrary values, inline styles, text sizes.
- `fr.cjs` / `fr2.cjs`: French comments, strings, test titles and identifiers. They use the TypeScript AST.

Paths are relative to `apps/atelier/src/renderer/src` unless stated otherwise.

---

## 0. Key numbers

| measure | value |
|---|---:|
| `.ts/.tsx` files in the renderer | 149 (25,401 lines) + 3 CSS files (1,579 lines) |
| live files (reachable from `main.tsx`, outside the gallery) | 125 files, 20,465 lines |
| **dead files** (unreachable from `main.tsx`) | **10 files, 2,861 lines** |
| **gallery-only files** (reachable only through `System.tsx`) | **7 files, 1,758 lines** |
| dead exports inside live files (window manager, etc.) | ≈ 30 symbols, about 500 lines including `windows.ts` (368) and its test (130) |
| files over 400 lines | 13 (3 of them dead) |
| component functions defined outside `components/ui` | 333 |
| component names defined twice | 10 pairs (see §3) |
| raw `<button>` outside `components/ui` | 132, of which **42 have more than 8 utility classes** |
| shadcn `<Button>` uses | 129, of which 45 add a `className` override |
| `className` strings over 200 characters | 39 |
| arbitrary Tailwind values `x-[…]` | **1,644** (1,090 `[var(--…)]`, ~245 px values, 32 raw colours) |
| inline `style={{…}}` | 85 |
| shadcn primitives in `components/ui` | 20, of which 2 are never used (`progress`, `resizable`) and 5 are used once |
| renderer components with a render test | **0**. The 7 renderer test files cover pure logic only. |
| French identifiers / CSS names (whole `src` + `scripts`) | ~1,084 references, ~205 distinct names, mostly `bureau-*` CSS |
| comments quoting French (« … ») / comments written in French | 559 / 108 |

Verdict: the fear is justified, but the problem is contained. About 4,600 lines (17%) can go with no visual change. The rest is not a pile of dead code. It is one live app built from parts of three directions: `bureau/` (the XP desktop), `design/` (the « Jarvis OS » system) and `shell/` (Discord). On top of that, nearly every UI need has 3 to 6 hand-made versions.

---

## 1. Inventory

### 1.1 Files over 400 lines, and what each one mixes

| file | lines | status | what it mixes |
|---|---:|---|---|
| `ChatThread.tsx` | 2,254 | live | 40 components in one file: the thread container, the stream, rows (`ToolRow`, `BlockLine`, `Item`, `Event`), the `Dot` state dot, prose rendering (`Prose`, a second one), cards (`ChangeCard`, `SubagentWork`), typing indicators (`TypingDots`, `TypingLine`, `NowLine`), `Lightbox` (a hand-made modal), `Composer` (about 280 lines), `Thumbnails`, `ConversationHeader`, `ConversationPreview`, and the logo (`VoiceMark`, which uses `bureau/window LOGO`). 20 raw buttons, 144 arbitrary values. |
| `Desktop.tsx` | 1,215 | **DEAD** | the old XP desktop: windows, taskbar, start menu, widgets, `SoundToggle`, `Clock`. |
| `MissionDashboard.tsx` | 939 | live | the mission dashboard and many shared parts that other files import from it: `Ctx` and `PeekTab` types, `TicketSheet`, `TicketDemo`, `TicketRelease`, `TicketDetail`, `AgentsLive`, `PaneEmpty`, `PaneTitle`, `SectionTitle` (unused), `FileRows`, `StepBar`, `NoteTimeline`. 13 files import from it. It acts as a parts library hidden inside a screen. |
| `Shade.tsx` | 908 | **DEAD** | the old pulled-down « shade » home screen. |
| `System.tsx` | 795 | gallery | the design-system page, opened from ⌘K « Système ». It shows **bureau-era** chrome (`TitleBar`, `WindowBand`, `WindowColumn`, `InstallerFrame`) and is the only thing that keeps 6 other files alive. |
| `Settings.tsx` | 793 | live | 10 settings sections in one file (Appearance, Agents, Skills, Folders, Worktrees, Jarvis, Phone, Editors…) plus `openSettings` and `useUpdateState`. |
| `SetupWizard.tsx` | 700 | live | `SetupStart`, `SetupAssistant`, `RepoList`, `Journey`, `SetupFiles`, `Apply`. 78 arbitrary values. |
| `Shell.tsx` | 617 | live | the Discord shell: router state, `MainHeader`, `AppScreen`, `HomeColumn`, a second `ProjectColumn`, `SidePanel`, and a hand-made dialog overlay (line 357). |
| `QuestionCard.tsx` | 577 | live | the question card, plus a local `Card`, `Head`, `Mark` and `Quiet` (an empty state). |
| `components/design/rich.tsx` | 541 | live | Markdown extras: `Figure`, `HeadButton`, `Enlarged` (a second lightbox), `Diagram` (mermaid), `Chart`, `BarsAcross`. |
| `ProjectFiles.tsx` | 484 | live | `Explorer`, `ChangesTool` (unused), `FileReader`, `Line`. |
| `ProjectWindow.tsx` | 461 | gallery | the bureau project window. Its default export is unused. `ProjectFrame` and `MissionsPane` are used only by `System.tsx`. |
| `ProjectOverview.tsx` | 413 | live | the overview page, plus a local `Banner` (also defined in design/banner), `LinkPill`, `Action`, `RepoHealth`, `Fact`, `Fortnight`, a local `MissionRow` (also defined in homeRecap), `Recent`. |

### 1.2 Every file, grouped by folder

Status legend: **live** = reachable from `main.tsx`; **gallery-only** = reachable only through `System.tsx`; **DEAD** = unreachable; **test** = a test file.


**(root)** — 59 files, 16041 lines

| file | lines | status |
|---|---:|---|
| ChatThread.tsx | 2254 | live |
| Desktop.tsx | 1215 | DEAD |
| MissionDashboard.tsx | 939 | live |
| Shade.tsx | 908 | DEAD |
| System.tsx | 795 | gallery-only |
| Settings.tsx | 793 | live |
| SetupWizard.tsx | 700 | live |
| Shell.tsx | 617 | live |
| QuestionCard.tsx | 577 | live |
| ProjectFiles.tsx | 484 | live |
| ProjectWindow.tsx | 461 | gallery-only |
| ProjectOverview.tsx | 413 | live |
| McpSection.tsx | 380 | live |
| App.tsx | 348 | live |
| Demo.tsx | 325 | live |
| FigmaAccounts.tsx | 306 | live |
| TaskManager.tsx | 235 | DEAD |
| PlanView.tsx | 223 | live |
| ProjectDocs.tsx | 216 | live |
| ProjectFigmaFiles.tsx | 208 | live |
| Trash.tsx | 206 | live |
| Chat.tsx | 199 | live |
| Browser.tsx | 197 | live |
| ProjectPage.tsx | 180 | live |
| MissionReleases.tsx | 167 | live |
| ProjectSecrets.tsx | 165 | live |
| SessionUsage.tsx | 163 | live |
| Palette.tsx | 157 | live |
| ClaudeAccounts.tsx | 156 | live |
| SkillTree.tsx | 140 | live |
| ComposerTools.tsx | 138 | live |
| Peek.tsx | 138 | live |
| useSetup.ts | 135 | live |
| GitHubAccount.tsx | 126 | live |
| McpInventory.tsx | 118 | live |
| SecretRequests.tsx | 117 | live |
| AskView.tsx | 101 | live |
| McpProposals.tsx | 92 | live |
| TaskbarPlayer.tsx | 89 | live |
| chatExport.ts | 87 | live |
| refs.ts | 78 | live |
| PathChip.tsx | 73 | live |
| StackLogo.tsx | 72 | live |
| LiveTrail.tsx | 65 | live |
| ProjectPiece.tsx | 63 | live |
| LinkChooser.tsx | 57 | live |
| useChat.ts | 52 | live |
| SetupExplorer.tsx | 48 | live |
| ServiceMark.tsx | 47 | live |
| TicketWindow.tsx | 41 | live |
| DeviceStart.tsx | 38 | live |
| chatExport.test.ts | 30 | test |
| refs.test.ts | 30 | test |
| releaseProof.test.ts | 19 | test |
| main.tsx | 18 | live |
| releaseProof.ts | 15 | live |
| ticketClaims.ts | 14 | live |
| useSessionThread.ts | 12 | live |
| env.d.ts | 1 | DEAD |

**components** — 1 files, 44 lines

| file | lines | status |
|---|---:|---|
| theme.tsx | 44 | live |

**components/bureau** — 21 files, 2267 lines

| file | lines | status |
|---|---:|---|
| windows.ts | 368 | live |
| installer.tsx | 283 | live |
| window.tsx | 192 | live |
| weekWidget.tsx | 135 | DEAD |
| windows.test.ts | 130 | test |
| widgetFrame.tsx | 122 | DEAD |
| aiGauge.tsx | 111 | live |
| missionHeader.tsx | 110 | live |
| column.tsx | 99 | gallery-only |
| identityRow.tsx | 96 | live |
| pane.tsx | 87 | live |
| tokensWidget.tsx | 84 | DEAD |
| sounds.ts | 80 | live |
| windowCard.tsx | 68 | gallery-only |
| logoCells.tsx | 54 | DEAD |
| menu.tsx | 52 | live |
| projectSquare.tsx | 52 | live |
| toast.tsx | 50 | live |
| errorDialog.tsx | 42 | live |
| appIcon.tsx | 29 | live |
| textTabs.tsx | 23 | live |

**components/conversation** — 2 files, 228 lines

| file | lines | status |
|---|---:|---|
| cards.tsx | 141 | live |
| members.tsx | 87 | live |

**components/design** — 25 files, 3026 lines

| file | lines | status |
|---|---:|---|
| rich.tsx | 541 | live |
| icons.tsx | 233 | live |
| state.tsx | 204 | live |
| illustrations.tsx | 190 | gallery-only |
| conversationSample.ts | 182 | live |
| settings.tsx | 180 | live |
| misc.tsx | 172 | live |
| canvas.tsx | 156 | live |
| code.tsx | 143 | live |
| askWindow.tsx | 112 | live |
| missionSample.ts | 110 | live |
| panel.tsx | 110 | live |
| projectIcon.tsx | 93 | live |
| jarvisMark.tsx | 92 | live |
| projectSample.ts | 87 | gallery-only |
| checkList.tsx | 86 | live |
| openWith.tsx | 79 | live |
| prose.tsx | 58 | live |
| setupSample.ts | 58 | gallery-only |
| banner.tsx | 31 | live |
| plainTabs.tsx | 28 | live |
| type.tsx | 24 | live |
| rich.test.ts | 23 | test |
| agentEmoji.ts | 19 | live |
| prNumbers.tsx | 15 | live |

**components/mission** — 9 files, 1123 lines

| file | lines | status |
|---|---:|---|
| parts.tsx | 355 | live |
| ticketPanel.tsx | 332 | live |
| page.tsx | 157 | live |
| markLine.tsx | 78 | live |
| marks.test.ts | 47 | test |
| marks.ts | 46 | live |
| salon.tsx | 40 | live |
| ticketTab.test.ts | 38 | test |
| ticketTab.ts | 30 | live |

**components/shell** — 6 files, 647 lines

| file | lines | status |
|---|---:|---|
| homeRecap.tsx | 309 | live |
| rows.tsx | 157 | live |
| projectRail.tsx | 73 | live |
| userBar.tsx | 66 | live |
| lists.ts | 35 | live |
| panelSlot.ts | 7 | live |

**components/ui** — 20 files, 1762 lines

| file | lines | status |
|---|---:|---|
| dropdown-menu.tsx | 267 | live |
| alert-dialog.tsx | 196 | live |
| select.tsx | 192 | live |
| dialog.tsx | 186 | live |
| command.tsx | 185 | live |
| context-menu.tsx | 96 | live |
| popover.tsx | 90 | live |
| button.tsx | 69 | live |
| progress.tsx | 55 | DEAD |
| resizable.tsx | 52 | DEAD |
| badge.tsx | 47 | live |
| card.tsx | 45 | live |
| hover-card.tsx | 45 | live |
| radio-group.tsx | 43 | live |
| tabs.tsx | 42 | live |
| sonner.tsx | 38 | live |
| checkbox.tsx | 33 | live |
| collapsible.tsx | 33 | live |
| input.tsx | 27 | live |
| textarea.tsx | 21 | live |

**lib** — 6 files, 263 lines

| file | lines | status |
|---|---:|---|
| plan.ts | 61 | live |
| editors.ts | 60 | live |
| figma.ts | 44 | live |
| missions.ts | 43 | live |
| diff.ts | 38 | live |
| cn.ts | 17 | live |

---

## 2. Dead code

Method: `graph.mjs` follows static `import`, `export … from` and dynamic `import()` from `main.tsx`. It resolves the `@/` and `cn` aliases from `tsconfig.web.json`. A second pass cuts `System.tsx` (the gallery). `sym.mjs` then checks each export: is it imported by a live file other than the gallery and the dead files, or used inside its own file?

### 2.1 Unreachable files: delete them, nothing renders differently

| file | lines | note |
|---|---:|---|
| `Desktop.tsx` | 1,215 | the XP desktop shell |
| `Shade.tsx` | 908 | the old home « shade » (only `Desktop` imports it) |
| `TaskManager.tsx` | 235 | the bureau task manager (only `Desktop` imports it) |
| `components/bureau/weekWidget.tsx` | 135 | desktop widget |
| `components/bureau/widgetFrame.tsx` | 122 | desktop widget frame |
| `components/bureau/tokensWidget.tsx` | 84 | desktop widget |
| `components/bureau/logoCells.tsx` | 54 | game-of-life logo |
| `components/ui/progress.tsx` | 55 | shadcn, never used |
| `components/ui/resizable.tsx` | 52 | shadcn, never used (`react-resizable-panels` dependency too) |
| `env.d.ts` | 1 | keep it: it is a type declaration file, not dead code |

The CSS used only by these files: `.bureau-haut` (bureau.css), `.logo-cell` and `.logo-cells` (jarvis.css). CSS classes never referenced from TypeScript, to check for dynamic names before deleting: `phase-en-cours`, `trajet-trace`, `trajet-flux`, `mission-arrive`, `state-glider` (index.css), `bureau-volet`, `etat-tourne`, `etat-rebond` (bureau.css).

`react-rnd` (package.json) is probably used only by `Desktop.tsx`. Check, then remove it with the file.

### 2.2 Gallery-only: alive only because « Système » (`System.tsx`) shows them

| file | lines | what the gallery uses |
|---|---:|---|
| `System.tsx` | 795 | the gallery itself (13 sections: bureau, window, conversation, question, mission, project, installer, settings, lists, buttons, states, icons, typography) |
| `ProjectWindow.tsx` | 461 | `ProjectFrame`, `MissionsPane`. Its default export `ProjectWindow` was used only by Desktop. |
| `components/design/illustrations.tsx` | 190 | through `bureau/column` |
| `components/bureau/column.tsx` | 99 | `WindowColumn`, `WindowBand` |
| `components/design/projectSample.ts` | 87 | sample data |
| `components/bureau/windowCard.tsx` | 68 | `WindowCard` |
| `components/design/setupSample.ts` | 58 | sample data |

The gallery shows the **bureau/Jarvis OS** look: XP-style `TitleBar`, `WindowBand`, `InstallerFrame`, a « bureau » section. It does not show the Discord shell that is live now. As documentation it is wrong today. Its `system.*` i18n block holds 215 keys, the biggest in `fr.json`.

### 2.3 Dead exports inside live files (unused outside dead files and the gallery)

- `components/bureau/windows.ts` (368 lines): the whole window manager is dead. That is `useWindows` (about 100 lines), `projectWindow`, `missionWindow`, `newWindow`, `appWindow`, `pageWindow`, `ticketWindow`, `contentOf`, `TOP`, `BAR`, plus `frameOf`, `clampPlace`, `snapFor`, `releasedPlace`, `rememberPlace`, `recallPlace` and `cycled`, which only `windows.test.ts` (130 lines) uses. Still live: `desktopSurface` (13 importers), `AppId`, `ProjectTool`, `PROJECT_TOOLS`, `isProjectTool`, `ProjectEntry`. They need a new home (`lib/surface.ts` or `shared/`).
- `components/bureau/window.tsx`: `DesktopWindow` (about 105 lines) is dead. Still live: `TitleSlot` (a context used by MissionDashboard and identityRow), `LOGO` (ChatThread), and `TitleBar`/`TitleMark`/`WindowButton`, used **by `components/ui/dialog.tsx`**. So every shadcn Dialog still draws the bureau title bar with its window « traffic lights ».
- `TaskbarPlayer.tsx`: the default `TaskbarPlayer` is dead. `TaskbarPlayerView`, `Record` and `useSpotify` are live through `shell/userBar`.
- `Trash.tsx`: `TrashIcon` is gallery-only.
- `components/bureau/menu.tsx`: `MenuLabel` and `MenuHead` are dead. The `MENU_*` class constants are live: 7 shadcn primitives import them.
- `components/bureau/projectSquare.tsx`: `DESKTOP_ICON`, `DESKTOP_LABEL`.
- `components/bureau/installer.tsx`: `ToolRows` (gallery).
- `components/bureau/sounds.ts`: `setMuted` (was the Desktop's sound toggle).
- `components/design/projectIcon.tsx`: `ProjectIcon` is unused outside its file (only `projectSquare` reaches into it).
- `components/design/panel.tsx`: `RowCell`.
- `components/design/icons.tsx`: `Clock`, `Database`, `GripVerticalIcon`, `PenLine`, `Scale`, `Zap`, `Send`.
- `MissionDashboard.tsx`: `SectionTitle`. `ChatThread.tsx`: `NowLine` (gallery only). `SessionUsage.tsx`: `DiscussionUsage`. `ProjectFiles.tsx`: `ChangesTool`. `lib/missions.ts`: `shippedOf`.
- Used only by tests (keep with their tests, or drop both): `LiveTrail.errorLineOf`, `useSetup.answersOf`, `mission/ticketTab.ticketTab`.

### 2.4 i18n leftovers

`fr.json` has 1,950 keys. A heuristic pass (the full key does not appear in the code, and no template-literal prefix covers it) flags **≈ 364 possibly unused keys**: `setupView` 49, `home` 49, `mission` 36, `assistant` 33, `chatView` 25, `bureau` 22, `purge` 18 and more. The block `bureau.*` (125 keys) and `taskManager.*` (30) are named after the dead direction. Check this with a stricter key-usage test before deleting.

---

## 3. Duplicates: the same UI need, built several times

For each need: the versions found, then **the one to keep** (the « kit » target). « shadcn » marks a primitive that already exists in `components/ui/`.

| need | versions found (file:line) | keep / build |
|---|---|---|
| **Button** | shadcn `Button` (129 uses, 45 with className overrides); 132 raw `<button>`, 42 of them restyled with more than 8 classes (worst: `bureau/windowCard.tsx:37` 24 classes, `ChatThread.tsx:357` 19, `bureau/aiGauge.tsx:100` 17, `ProjectOverview.tsx:202`/`:212`, `ProjectWindow.tsx:338`/`:370`, `ComposerTools.tsx:42`, `Shell.tsx:365`/`:452`/`:508`, `MissionReleases.tsx:124`, `QuestionCard.tsx:369`, `mission/ticketPanel.tsx:237`/`:313`, `shell/rows.tsx:67`); `WindowButton` (bureau/window.tsx:44); `CloseButton` (mission/parts.tsx:335); `CopyButton` (design/code.tsx:78); `HeadButton` (design/rich.tsx:46); `InstallerButtons` (bureau/installer.tsx:173); `NewMissionButton` (ProjectWindow.tsx:453); `Action` (ProjectOverview.tsx:210); `BackToPresent` (ChatThread.tsx:354) | shadcn `Button` with real variants: `primary`, `secondary`, `ghost`, `danger`, `link`, `row`, `icon`. Its current variants are bureau gradients (`bg-[image:var(--bureau-bouton…)]`) and `outline` = `secondary` (identical strings). |
| **Tabs** | shadcn `Tabs` (`ui/tabs.tsx`, uses `.bureau-onglet-texte`, used in ProjectPage + gallery); `TextTabs` (bureau/textTabs.tsx:11, same bureau class, MissionDashboard); `PlainTabs` (design/plainTabs.tsx:7, Discord style); `PaneTabs` (mission/parts.tsx:159, wraps PlainTabs); `Segments` (design/settings.tsx:136, segmented control) | one `Tabs` on Radix with 2 looks: `underline` and `pill` (Discord). `Segments` becomes a `ToggleGroup`. Delete `TextTabs`. |
| **Row (list item)** | `SettingsRow` (design/settings.tsx:80), `SalonRow` (shell/rows.tsx:100), `RailItem` (shell/projectRail.tsx:58), `IdentityRow` (bureau/identityRow.tsx:14), `Row` (homeRecap.tsx:204), `Row` (ProjectSecrets.tsx:131), `MissionRow` ×2 (homeRecap.tsx:221, ProjectOverview.tsx:348), `TaskRow` (PlanView.tsx:143), `ShipmentRow` (MissionReleases.tsx:108), `ToolRow` (ChatThread.tsx:1163), `CheckRow` (design/checkList.tsx:40), `FactRows` (bureau/installer.tsx:228), `Fact` (ProjectOverview.tsx:279), `Facts` (design/misc.tsx:41), `RowCell` (design/panel.tsx:107), the `ROW` constant (ChatThread.tsx:858) | one `Row` (leading slot · label · meta · trailing slot, sizes `sm` 28 / `md` 36 / `lg` 44, `selected`, `interactive`) and one `FactList` (key/value) |
| **Pill / Badge / Chip** | shadcn `Badge` (used once, PathChip); `StateChip` (mission/parts.tsx:41); `LanePill` (mission/parts.tsx:235, inline `color-mix` styles); `RecommendedPill` (AskView.tsx:75); `LinkPill` (ProjectOverview.tsx:200); `CountBadge` (shell/rows.tsx:14); `CountCap` (bureau/pane.tsx:44); `PathChip` (PathChip.tsx:18); `StateLabel` (design/state.tsx:146); `TicketTypeLabel` (design/type.tsx:17); `StateMark` (MissionReleases.tsx:77); `Kind` (Palette.tsx:30); `Shortcut` (design/misc.tsx:151, a key cap); plus 6 hand-made `rounded-full px-…` pills (AskView:79, ChatThread:360, ChatThread:2064, ProjectOverview:202, parts:43, parts:239) | shadcn `Badge` with `tone` (neutral/active/attention/success/danger) × `variant` (soft/outline/count) and an optional dot. `Kbd` for key caps. |
| **Card / Surface** | shadcn `Card` (2 uses: ProjectDocs, ProjectPiece; exports a `glassClass` leftover); `Card` (QuestionCard.tsx:136, the same name as shadcn's); `TicketCard` (Peek.tsx:66); `MissionCard` (ProjectWindow.tsx:366); `ChangeCard` (ChatThread.tsx:1280); `ResultCard`/`Embed` (conversation/cards.tsx:128/70); `WindowCard` (bureau/windowCard.tsx:15); `Tile` (homeRecap.tsx:160); `TicketTile` (mission/parts.tsx:283); `AskTile` (design/askWindow.tsx:106); `Panel` (homeRecap.tsx:194); `Banner` ×2 (design/banner.tsx:10, ProjectOverview.tsx:154); `WidgetFrame` (dead) | shadcn `Card` (one surface, `interactive`, `tone`), plus `Banner` (one) |
| **Dialog / modal** | shadcn `Dialog` (draws the **bureau TitleBar** with a hard-coded French « Fermer », `ui/dialog.tsx:82`/`:104`); raw `DialogPrimitive.Overlay` copied 3 times (Shell.tsx:357, design/askWindow.tsx:45, mission/page.tsx:124); shadcn `AlertDialog` (ErrorDialog, Trash); `AskWindow` (design/askWindow.tsx:13); `SecretWindow` (SecretRequests.tsx:39); `TokenDialog` (McpSection.tsx:285); 2 hand-made lightboxes: `fixed inset-0` divs without focus trap or Esc handling from Radix (ChatThread.tsx:1830 `Lightbox`, design/rich.tsx:72 `Enlarged`) | shadcn `Dialog` rewritten for the shell (no title bar), sizes `sm`/`md`/`lg`/`sheet`/`media`; one `Lightbox` on top of it |
| **Menu** | shadcn `DropdownMenu` (12 uses), `ContextMenu` (live only in bureau/window.tsx), `Select`, `Popover`, `HoverCard`, `Command`; all of them import their look from **`components/bureau/menu.tsx`** (`MENU_PANEL`, `MENU_ROW`…), so the primitives depend on the dead direction's folder. `FileMenu`/`OpenWithItems` (design/openWith.tsx), `ModelMenu` (ComposerTools.tsx:71), `LineActions` (ChatThread.tsx:750). Hand-made floating panels: Desktop.tsx:974, System.tsx:213 | keep the shadcn menus; move the `MENU_*` strings into `components/ui/menu-styles.ts` (or into each primitive) |
| **Avatar / Disc / Square** | `Avatar` (shell/userBar.tsx:59); `AuthorAvatar` (conversation/members.tsx:63, inline style for size and colour); `AccountSquare` (design/settings.tsx:173); `ProjectSquare` (bureau/projectSquare.tsx:21, 13 importers); `ProjectIcon` (design/projectIcon.tsx:55); `AppIcon` (bureau/appIcon.tsx:26); `StackLogo` (StackLogo.tsx:46); `ServiceMark` (ServiceMark.tsx:14); `RowIcon` (bureau/pane.tsx:85); `RailItem` (projectRail). **Jarvis logo drawn 6 ways**: `JarvisMark` (design/jarvisMark.tsx:26), `TitleMark` (bureau/window.tsx:69), `LogoSquare` ×2 (bureau/toast.tsx:44 and bureau/installer.tsx:272, same name, different drawing), `LogoCells` (dead), `VoiceMark` (ChatThread.tsx:373) | one `Avatar` (round/square, `size`, image/initial/colour, `status` slot) and one `JarvisMark` (`size`, `working`) |
| **Empty state** | `EmptyState` (bureau/pane.tsx:58, 10 uses); `EmptyRow` ×2 (design/settings.tsx:115, shell/rows.tsx:155, same name); `PaneEmpty` (MissionDashboard.tsx:511); `Empty` and `Zero` (homeRecap.tsx:307/303); `Quiet` (QuestionCard.tsx:478); inline `<p>` « no tickets » (mission/parts.tsx:256 and others) | `EmptyState` (`block` and `inline` versions) |
| **Section header / title** | `PaneHead` (bureau/pane.tsx:16); `PanelHead` (design/panel.tsx:16); `PaneTitle` (MissionDashboard.tsx:519, also imported by SessionUsage); `SectionTitle` (MissionDashboard.tsx:529, unused); `Title` (homeRecap.tsx:184); `PageTitle` (bureau/installer.tsx:211); `Category` (shell/rows.tsx:46); `SettingsSection` (design/settings.tsx:18); `Head` (QuestionCard.tsx:154); `HeadRow` (TaskManager, dead); `MainHeader` (Shell.tsx:397); `ConversationHeader` (ChatThread.tsx:2173); `MissionHead` (mission/parts.tsx:54); `TicketHead` (MissionDashboard.tsx:97); `WindowBand` (gallery) | `SectionHeader` (title · count · actions) and `PageHeader` (the 48 px band of the shell) |
| **State dot** | `Dot` (ChatThread.tsx:839, the cleanest: 6 states); `StateIcon` (design/state.tsx:64); `StateMark` (MissionReleases.tsx:77); 26 hand-made `size-1.5/2 rounded-full` dots (QuestionCard:472, Demo:42, ProjectOverview:105/124/213/353, MissionReleases:93, MissionDashboard:167, TaskbarPlayer:86, askWindow:95, rich:355/474, homeRecap:165/228, checkList:30/31, missionHeader:60, rows:149, parts:44/240, markLine:30/62, ticketPanel:248/249/321) | `StateDot` (move `Dot` out of ChatThread) |
| **Progress line / gauge** | shadcn `Progress` (never used); `ProgressStrip` (bureau/missionHeader.tsx:46); `StepBar` (MissionDashboard.tsx:729); `WaitBar` (mission/ticketPanel.tsx:168); `Meter` (homeRecap.tsx:175); `StepsLine`/`MarkLine` (mission/markLine.tsx); `Steps` (design/panel.tsx:77); `RoundSteps` (design/askWindow.tsx:82); `ContextRing` (ComposerTools.tsx:56); `AiGauge` (bureau/aiGauge.tsx) | shadcn `Progress` (bar), `Steps` (segmented), `Ring` (circular) |
| **Toggle / checkbox** | shadcn `Checkbox` (6 uses); hand-made `CheckBox` (design/checkList.tsx:13); `Segments` (radio group, see Tabs); shadcn `RadioGroup` (SetupWizard); `SoundToggle` (dead) | shadcn `Checkbox`, `ToggleGroup`, `RadioGroup` |
| **Toast** | `sonner` `Toaster` + `DesktopToast` (bureau/toast.tsx:17, a custom body, 6 importers) | keep sonner; rename and restyle `DesktopToast` as `Toast` |
| **Prose / Markdown** | `Prose` (design/prose.tsx:11); a second memoised `Prose` (ChatThread.tsx:948); `Md` (PlanView.tsx:18); `.doc` CSS in index.css | one `Markdown` |
| **Two screens with the same name** | `TicketSheet` (MissionDashboard.tsx:183 and mission/page.tsx:105); `ProjectColumn` (Shell.tsx:483 and ProjectWindow.tsx:270); `Figure` (design/rich.tsx:21 and bureau/weekWidget.tsx:102) | rename or merge |

---

## 4. shadcn usage

`components/ui/` holds 20 primitives. JSX uses outside `ui/`, counting live files only (the gallery's uses in brackets):

| primitive | uses | live files | note |
|---|---:|---:|---|
| Button | 129 | 25 (+13 in gallery) | 45 uses add a `className`; variants are bureau gradients; `outline` is the same as `secondary` |
| Input | 17 | 10 | 8 raw `<input>` elsewhere (SecretRequests, Settings, QuestionCard, ChatThread, Browser, ProjectWindow, Desktop) |
| DropdownMenu | 12 | 10 | look from `bureau/menu.tsx` |
| Dialog | 8 | 6 | draws the bureau `TitleBar`; 3 places bypass it with a raw `DialogPrimitive.Overlay` |
| Checkbox | 6 | 4 | one hand-made `CheckBox` too |
| Collapsible | 6 | 2 | |
| HoverCard | 6 | 4 | |
| Tabs (+List/Trigger) | 3 | 1 (ProjectPage) | `TextTabs`, `PlainTabs` and `Segments` bypass it |
| ContextMenu | 3 | 1 (bureau/window.tsx) | in practice only the bureau window used it |
| Textarea | 3 | 2 | 2 raw `<textarea>` (the composer) |
| RadioGroup | 3 | 1 | |
| AlertDialog | 2 | 2 | |
| Card | 2 | 1 | exports a `glassClass` leftover |
| Command | 2 | 1 (Palette) | |
| Select | 2 | 1 | |
| Badge | 1 | 1 | about 15 hand-made pills instead |
| Popover | 1 | 1 | |
| Toaster (sonner) | 1 | 1 | |
| Progress | 0 | 0 | ~9 hand-made progress components instead |
| Resizable | 0 | 0 | |

Places that go around the primitives: 42 raw `<button>` with more than 8 classes (list in §3); 3 raw Radix dialog overlays; 2 `fixed inset-0` lightboxes; 2 hand-made floating menu panels (Desktop.tsx:974, System.tsx:213); 1 hand-made checkbox; about 15 pills; about 9 progress bars.

Structural problem: 7 of the 20 shadcn files (`context-menu`, `command`, `dropdown-menu`, `hover-card`, `popover`, `select`, `dialog`) import from `components/bureau/`. The base layer depends on the folder of an abandoned direction.

---

## 5. Styling hygiene at component level

- **className over 200 characters: 39.** Worst: `design/prose.tsx:25` (555), `design/askWindow.tsx:50` (476), `mission/page.tsx:130` (433), `ui/command.tsx:54` (405), `Shell.tsx:360` (397), `ProjectWindow.tsx:341` (335), `Desktop.tsx:1014` (327), `MissionDashboard.tsx:828` (299), `ChatThread.tsx:292` (287), `ChatThread.tsx:360` (275), `SecretRequests.tsx:95` (272), `mission/parts.tsx:105` (266), `bureau/aiGauge.tsx:104` (262), `McpInventory.tsx:65` (253), `design/projectIcon.tsx:85` (243).
- **Arbitrary values: 1,644** (`metrics.mjs`).
  - `[var(--…)]`: 1,090. `text-[var(--…)]` 706, `bg-` 160, `border-` 137, `rounded-` 66, `shadow-` 10 and more. The top ones: `text-[var(--bureau-ink-muted)]` 210, `text-[var(--strong-foreground)]` 161, `text-[var(--reading-foreground)]` 94, `text-[var(--shell-card-meta)]` 69, `text-[var(--bureau-ink-faint)]` 65. These are colours in the wrong syntax; the tokens audit handles them. For components, they are the main reason classNames are so long.
  - px values: ~245. `max-w-[…px]` 36, `w-[…px]` 32, `text-[…px]` 28, `min-` 23, `h-` 21, `pl-` 18, `rounded-[…px]` 17, `size-` 17, `leading-` 11 and more.
  - raw colours: 32 (`bg-[rgb(…)]`, `color-mix`, `#…`). Files: MissionReleases 4, mission/parts 4, ChatThread 4, the dead widgets 7, Shell, QuestionCard, ProjectOverview, ticketPanel, mission/page, askWindow, cards, installer, AskView.
  - `data-[…]`, `aria-[…]`, `has-[…]`, `group-[…]`: about 120. These are fine: variant selectors.
- **Inline `style={{…}}`: 85.** About 13 set colours (`color-mix` per tone): ChatThread 3, ticketPanel 2, parts 2, markLine 2, rich 2, MissionReleases 1, members 1. The rest are mostly sizes in px (avatars, logos), which a `size` prop on the kit would cover.
- **Typography: the declared scale is used, with leaks.** index.css declares `caption 11`, `small 12`, `body 13`, `row 14`, `reading 15`, `heading 15`, `salon 16`, `title 20`, `display 26`. Uses: `text-small` 356, `text-body` 212, `text-caption` 30, `text-row` 26, `text-heading` 15, `text-reading` 14, `text-title` 8, `text-display` 2, `text-salon` 2. Tailwind's own sizes (`text-xs`, `sm`, `lg`…) are never used, which is good. But there are **28 arbitrary `text-[Npx]`** values, 12 different sizes, 6 of them off the scale: 12.5, 13.5, 17, 18, 21, 24, 28. They are in 19 files (Settings, Shell, ProjectWindow, QuestionCard, ChatThread, Demo, ProjectPiece, ProjectOverview, SetupWizard, MissionDashboard, ProjectDocs, design/settings, design/banner, design/panel, shell/rows, mission/parts, mission/ticketPanel, and the dead widgets). `heading` and `reading` are both 15 px. `font-mono` appears 219 times, a lot for « mono for facts only ».
- **Radius: three systems side by side.** Named tokens (`rounded-control` 56, `rounded-card` 21, `rounded-square` 2, `rounded-xs`/`sm`/`md`), bureau variables (`rounded-[var(--bureau-r-controle)]` 26, `-entree` 18, `-item` 8, `-menu` 5, `-icone` 4, `-carte` 2, `-icone-projet` 2) and raw px (`rounded-[8px]` 4, `[6px]` 4, `[10px]` 2, `[1.3px]` 2). index.css also declares `--radius-chip`, `-button`, `-control`, `-small` and `-square` on top of `xs`…`2xl`: 12 radius tokens for 4 real values (4/6/8/12).
- **CSS files with component styles:** `bureau.css` (531 lines, 44 classes), `jarvis.css` (313, 20), `index.css` (735, 43). Classes such as `.bureau-onglet-texte`, `.bureau-carre` and `.anim-apparait` are component styles kept outside the components.

---

## 6. Naming and structure, and French across `apps/atelier/src` and `scripts/`

### 6.1 Folders against what they hold

| folder | files / lines | what it really is |
|---|---|---|
| `(root)` | 70 files | screens **and** widgets, flat. 13 of them over 400 lines. `MissionDashboard.tsx` is a parts library in practice. |
| `components/bureau/` | 21 files, 2,267 lines | named after the abandoned XP desktop. **5 files dead** (logoCells, tokensWidget, weekWidget, widgetFrame, plus most of windows.ts and window.tsx). 2 gallery-only (column, windowCard). But it also holds **live core pieces**: `pane.tsx` (EmptyState/PaneHead, 14 importers), `projectSquare.tsx` (13), `menu.tsx` (the look of 7 shadcn primitives), `toast.tsx` (6), `windows.ts#desktopSurface` (13), `errorDialog`, `missionHeader`, `identityRow`, `installer`, `aiGauge`, `appIcon`, `sounds`, `textTabs`. |
| `components/design/` | 26 files | the « Jarvis OS » system. Mixes primitives (icons, state, misc, settings, checkList, plainTabs, panel, banner), content renderers (rich, prose, code), brand (jarvisMark, projectIcon, illustrations) and **gallery sample data** (conversationSample, missionSample, projectSample, setupSample; `mission/salon.tsx` imports missionSample and conversationSample for `MissionSampleSalon`). |
| `components/shell/` | 7 files | the current Discord shell. Clean, but it has its own `EmptyRow`, `CountBadge`, `Avatar`. |
| `components/mission/`, `components/conversation/` | 10 + 2 files | domain parts; still import from `MissionDashboard.tsx` and `bureau/`. |
| `components/ui/` | 20 files | shadcn, restyled with bureau tokens and `bureau/menu.tsx`. |

Leftovers named after abandoned directions, in live code: `desktopSurface`, `DesktopToast`, `DESKTOP_ICON`/`DESKTOP_LABEL`, `WindowButton`/`TitleBar`/`TitleMark`/`TitleSlot`, `WindowColumn`/`WindowBand`/`WindowCard`, `bureau-*` CSS variables and classes (855 references, 117 distinct names in TS/TSX), `BureauSection`, i18n blocks `bureau.*` (125 keys) and `taskManager.*` (30). From the cells/game-of-life direction: `LOGO` cells, `logo-cell(s)`, `state-glider`, `LogoSquare` (glider). From the OS direction: `os`, `window`, `desk` (`MAX_DESKS`).

### 6.2 French in the code (whole `apps/atelier/src` + `scripts/`)

Rule to apply: no French in identifiers, file names, comments, test titles or CSS names. UI text stays French, but only through `t()` keys in `apps/atelier/src/shared/i18n/fr.json`. Text sent to the AI is English (memory « L'IA lit en anglais »).

**Identifiers and CSS names** (`fr2.cjs`: TypeScript identifiers, class strings and CSS selectors/variables, split on camelCase/kebab and matched against a French lexicon checked by hand):

| area | references | distinct names | files |
|---|---:|---:|---:|
| renderer | 985 | 161 | 66 |
| main | 37 | 22 | 2 |
| scripts | 62 | 22 | 3 |
| shared, preload, mcp | 0 | 0 | 0 |

Worst files: `renderer/src/bureau.css` 381 refs / 150 names (`--bureau-filet`, `-fenetre`, `-survol`, `-creux`, `-panneau`, `-r-controle`, `-r-entree`, `-onglet`, `-tache`, `-jauge`, `-lecteur-*`, `-bouton-principal-texte`, `-sur-couleur`, `-ambre-*`, `-brillant-*`, `-feu-fermer`…); `renderer/src/jarvis.css` 187 / 145; `Desktop.tsx` 37 (dead); `System.tsx` 36; `main/db.ts` 35 (mostly **historical migrations** that rename old French tables/columns: keep those names, since the old schema is matched by name; only the migration labels such as `"le schéma passe à l'anglais"` can be translated, because migrations are tracked by index in `pragma user_version`, not by name); `scripts/stub-questions` 35; `scripts/capture.mjs` 22 (`sortie`, `attente`, `evaluer`, `quoi`, `valeur`); `design/rich.tsx` 21; `SetupWizard.tsx` 20; `MissionDashboard.tsx` 18; `ChatThread.tsx` 17; `ui/button.tsx` 17; `index.css` 14; `bureau/aiGauge.tsx` 13; `design/settings.tsx` 13. Most frequent words: filet 141, bord 117, fenetre 85, ombre 83, texte 57, onglet 44, tache 43, survol 42, bouton 38, jauge 38, controle 36, etape 32. TS identifiers: `Statut`/`statutOf`/`missionStatut` (missionHeader.tsx, Desktop.tsx), `data-ton`, `anim-apparait`, `etat-*` classes.

**French file and folder names:** `renderer/src/bureau.css`, `components/bureau/`, `components/mission/salon.tsx` (`MissionSalon`; the i18n key is `missionSalon`). Scripts: `scripts/atelier` (and the app folder `apps/atelier` itself; renaming the app folder is out of scope here, but flag it).

**Comments** (`fr.cjs`, every comment through the TS AST; « written in French » = French after removing quoted text; « quoting » = an English comment that quotes Theo in French « … »):

| area | comment lines | written in French | English comments with French quotes |
|---|---:|---:|---:|
| renderer | 3,123 | 64 | 389 |
| shared | 1,038 | 3 | 51 |
| main | 2,156 | 5 | 90 (+5 in tests) |
| mcp | 102 | 0 | 8 (+1 in tests) |
| preload | 81 | 0 | 7 |
| scripts | 93 | 26 | 8 |
| **total** | | **108** | **559** |

Worst for comments written in French: `renderer/src/index.css` 33, `scripts/atelier` 11, `Shade.tsx` 10 (dead), `scripts/stub-questions` 10, `ChatThread.tsx` 7, `scripts/capture.mjs` 5 (the whole usage header), `main/db.ts` 4, `MissionDashboard.tsx` 3. Worst for French quotes: `ChatThread.tsx` 57, `MissionDashboard.tsx` 28, `Shade.tsx` 26, `main/db.ts` 24, `index.css` 17. The quotes (« Theo, 2026-10-26 : … ») are design history. Move them to `docs/design/` or to commit messages, and keep only the English rule in the comment.

**French strings outside `fr.json`** (string literals and JSX text detected as French, outside test titles):

- renderer: **3**. `components/ui/dialog.tsx:82`/`:104` `label="Fermer" title="Fermer  (Esc)"` (missed by the heuristic, found by grep), `chatExport.ts:34` « en échec », `design/setupSample.ts:27` (gallery sample). The renderer goes through `t()` almost everywhere.
- main: **46**. `main/db.ts` 21 (migration labels and SQL comments), `main/figmaAccounts.ts:53-55` (3 user-facing errors: « Figma refuse ce jeton… », should be i18n), `main/draft.ts:349/457/595` (text sent to agents, such as « Réponse de l'utilisateur… » and « # Écrit par Jarvis… », should be English per the memory rule), `main/trail.ts:33/60` (hook script headers), `main/index.ts:1105/1139/1364` (commit messages « docs(jarvis): mémoire corrigée — » and logs), `main/keptAnswers.ts:41/48/64` (logs), `main/update.ts:75` (an error shown to the user), `main/db.ts:1370` « Migration … a échoué ».
- mcp: 8 (`mcp/server.mjs:463-539`, French examples inside English tool descriptions: « Sans recette utilisée », « Des quantités justes ». Probably deliberate examples; decide case by case).
- shared: 4 (`shared/setupPieces.ts:11-18`, piece titles « Se connecter à l'app », « Le ménage »: UI text outside fr.json).
- scripts: 33 (`scripts/stub-questions` 31, French fixture questions; `scripts/atelier`; `scripts/capture.mjs:18` error).

**Test titles:** 620 `it`/`test`/`describe` titles; **6 in French** (main 3, shared 3). Tests also hold 89 French string literals as fixtures (shared 41, mcp 27, main 19, renderer 2). Expected values such as `toBe('Annuler')` (`shared/i18n/index.test.ts:6`) and `toBe('Aucun')` (`main/db.test.ts:283`) test the French UI on purpose and are fine.

**i18n key names** with French segments: 126 keys out of 1,950, mainly the `bureau.*` prefix.

---

## 7. Tests and gallery

- Renderer test files: `chatExport.test.ts`, `refs.test.ts`, `releaseProof.test.ts`, `components/bureau/windows.test.ts` (tests only the **dead** window manager), `components/design/rich.test.ts`, `components/mission/marks.test.ts`, `components/mission/ticketTab.test.ts` (tests `ticketTab`, which no live code uses). All test pure functions. **No component is rendered in any test.** There is no jsdom/happy-dom, no Testing Library, no Playwright, no story tool, no ESLint/Biome/oxlint in `apps/atelier`.
- Gallery: `System.tsx` (« Système », in ⌘K) is the only visual gallery. It is out of date: it shows bureau chrome and not the Discord shell, and it is the only thing keeping 1,758 lines alive.
- What exists for visual checks: `scripts/capture.mjs` takes a CDP screenshot of a running Jarvis (`ATELIER_CDP`, default 9339; the test Jarvis captures on 9341). It can click a label (`--clic`) or run JS (`--js`) before the shot. This is the base for the before/after checks below.

---

## 8. Remediation plan, in thin vertical slices

Shared rules:
- One commit per slice, pushed (memory « Committer et pousser au fil de l'eau »).
- No Prettier.
- Renderer changes reload Theo's window: warn him first, and never reinstall while a session runs.

**Visual check used by every slice (build it in slice 0):** `scripts/shots.mjs` drives the test Jarvis (port 9341) through about 15 fixed screens:
- home
- a project's overview, missions, discussions, foundation, memory, Figma, secrets and MCP pages
- one mission salon with the ticket panel open
- one conversation with a tool burst, a question card and a diff card
- settings
- ⌘K
- a dialog
- a dropdown menu

Before each shot it injects `*{animation:none!important;transition:none!important;caret-color:transparent}` and freezes time. It saves PNGs to `.scratch/shots/<slice>/before|after` and compares them pixel by pixel (Electron `nativeImage` bitmaps, or a 30-line PNG compare in Node). Pass = 0 changed pixels on every screen, except where the slice is meant to change the look (then Theo looks at the diff).

| # | slice | goal | files | risk | how to check |
|---|---|---|---|---|---|
| 0 | **Measurement harness** | `shots.mjs` (above) plus `graph.mjs` and `metrics.mjs` moved into `apps/atelier/scripts/`, with a `pnpm audit:ui` that prints the §0 numbers | new scripts only | none | the script runs twice with 0 diff |
| 1 | **Delete unreachable files** | remove Desktop, Shade, TaskManager, the 4 bureau widgets, ui/progress, ui/resizable, `.bureau-haut`, `.logo-cell(s)`; drop `react-rnd` if unused | §2.1 (≈ 2,860 lines) | very low: nothing imports them | `pnpm typecheck`, `pnpm test`, `graph.mjs` reports 0 unreachable, shots 0 diff |
| 2 | **Delete dead exports** | strip the window manager from `windows.ts` (keep `desktopSurface`, `AppId`, `ProjectTool`…) and delete `windows.test.ts`; strip `DesktopWindow`; remove the other symbols in §2.3 | windows.ts, window.tsx, TaskbarPlayer, menu.tsx, projectSquare, installer, sounds, icons, panel, MissionDashboard, SessionUsage, ProjectFiles, missions | low | typecheck, tests, `sym.mjs` empty, shots 0 diff |
| 3 | **Decide on the gallery** | either delete « Système » with its 6 gallery-only files and the `system.*` keys (−1,758 lines, −215 keys), or rebuild it in slice 7 as a kit page. Recommendation: **delete now**, then rebuild a small kit page once the kit exists. | System.tsx, ProjectWindow, column, windowCard, illustrations, *Sample.ts, Palette entry, `AppId 'system'` | low (one ⌘K entry disappears) | shots 0 diff except the ⌘K list (one fewer row) |
| 4 | **Untangle the base layer from `bureau/`** | move the `MENU_*` constants into `components/ui/menu-styles.ts`; give `ui/dialog.tsx` its own header (no `TitleBar`/`WindowButton`, « Fermer » through `t()`); move `desktopSurface` and the tool types to `lib/surface.ts`; move `TitleSlot` and `LOGO` next to their users | ui/*, bureau/menu, bureau/window, bureau/windows | medium for the dialog (its look changes on purpose) | shots: 0 diff except dialogs, which Theo checks once |
| 5 | **Kit, part 1: atoms** | under `components/kit/`, built on shadcn and Radix with `cva`: `Button` (primary/secondary/ghost/danger/link/row/icon × sm/md/lg), `Badge`/`Pill` (tone × soft/outline/count, optional dot), `StateDot`, `Avatar` (round/square, image/initial/colour), `JarvisMark` (one logo), `Kbd`. Each has one test file that renders every variant (add `happy-dom` + `@testing-library/react`) | new files only | none (unused yet) | unit tests; a small kit page (see slice 3) |
| 6 | **Kit, part 2: composites** | `Row` (leading · label · meta · trailing; sm/md/lg; selected/interactive), `SectionHeader`, `PageHeader`, `EmptyState` (block/inline), `Card`/`Surface`, `Tabs` (underline/pill) + `ToggleGroup` (Segments), `Progress`/`Steps`/`Ring`, `Dialog` sizes + `Lightbox`, `Menu` (re-exports of the restyled shadcn menus) | new files only | none | unit tests, kit page |
| 7 | **Migrate, one need per slice** (each a separate commit, in this order): 7a StateDot (26 hand-made dots + Dot/StateIcon/StateMark) · 7b Badge/Pill (≈15) · 7c EmptyState (7 versions) · 7d SectionHeader (≈12) · 7e Tabs (TextTabs, PlainTabs, PaneTabs, Segments) · 7f Avatar + JarvisMark (6 logos, 10 squares) · 7g Progress (≈9) · 7h Dialog/Lightbox (3 raw overlays, 2 lightboxes) · 7i Row (≈16) · 7j Card (≈12) · 7k Button (42 heavy raw buttons, 45 overrides) | the call sites listed in §3 | medium. A migration may move a pixel; the goal is **0 diff**, and where a version must be picked, Theo picks it once | shots per slice; `metrics.mjs` numbers go down |
| 8 | **Split the giant files** (no behaviour change) | `ChatThread.tsx` → `conversation/{Thread,Stream,ToolRow,Composer,Lightbox,Header}.tsx`; `MissionDashboard.tsx` → `mission/ticket/*` + `mission/types.ts` (the `Ctx` type); `Settings.tsx` → `settings/<section>.tsx`; rename duplicate names (`TicketSheet`, `ProjectColumn`, `Figure`, `MissionRow`, `Row`, `Card`, `Banner`, `LogoSquare`, `EmptyRow`) | ChatThread, MissionDashboard, Settings, SetupWizard, Shell, QuestionCard | low (moves only) | typecheck, tests, shots 0 diff |
| 9 | **Rename folders after the live design** | `components/bureau/*` live parts → `kit/` or `shell/`; `design/*Sample.ts` → removed or `kit/samples`; `bureau.css` + `jarvis.css` component classes → next to their components or into `index.css` `@layer components`, with English names; root screens → `screens/` | folders | low (moves) | typecheck, shots 0 diff |
| 10 | **French out of the code, area by area** (mechanical, the look stays the same): 10a **renderer CSS names**: rename `--bureau-*`/`.bureau-*`/`.anim-apparait`/`.etat-*` to English (`--line`, `--window`, `--hover`, `--well`, `--panel`…) together with the tokens audit, one sed map per file, CSS and TSX in the same commit · 10b **renderer identifiers and files**: `Statut`→`Status`, `data-ton`→`data-tone`, `salon.tsx`→`channel.tsx`, `bureau/` (already gone after slice 9) · 10c **comments**: translate the 108 French comments; turn the 559 French quotes into an English line (keep the date; move the quote to `docs/design/history.md` if worth keeping) · 10d **main/shared/mcp strings**: user-facing text (`figmaAccounts.ts:53-55`, `update.ts:75`, `db.ts:1370`, `shared/setupPieces.ts`, `chatExport.ts:34`, `ui/dialog.tsx` « Fermer ») → `fr.json` keys; text sent to the AI (`draft.ts`, `trail.ts` hook headers, `index.ts` commit messages) → English; migration labels in `db.ts` → English (safe: tracked by index); **old French table/column names inside old migrations stay as they are** · 10e **tests**: 6 French titles → English; French fixtures stay only where they test French text · 10f **scripts**: `capture.mjs` (`sortie`→`output`, `attente`→`pending`, `evaluer`→`evaluate`, `quoi/valeur`→`flag/value`, header and errors in English), `stub-questions` and `scripts/atelier` comments and messages · 10g **i18n keys**: rename `bureau.*` and other French key segments (126 keys), delete the ≈364 unused keys after a strict check | per area, as listed | low, if each sed map is checked with typecheck + tests + shots; the danger is CSS names built at runtime (`` `etat-${x}` ``), so grep for template-built class names first | typecheck, tests, shots 0 diff, `fr2.cjs` reports 0 for the area |
| 11 | **Guard against regressions** | a vitest « hygiene » test (no new tool needed) that fails when: a raw `<button` appears outside `components/kit` and `components/ui`; an arbitrary colour (`-[#`, `-[rgb`, `-[color-mix`, `-[var(--…)]` on text/bg/border) appears in TSX; a `text-[Npx]` or `rounded-[Npx]` appears; a `fixed inset-0` appears outside kit; a file is unreachable from `main.tsx` (graph.mjs logic); a component file goes over 400 lines (allow-list shrinking to 0); a French word from the lexicon appears in an identifier or CSS name; a JSX text or `label=`/`title=` literal with letters is not a `t()` call. Each rule starts as a ratchet: the current count is written in the test, and the test fails if the count goes up | `apps/atelier/src/renderer/hygiene.test.ts` | none | `pnpm test` in CI and before each commit |

Expected size after slices 1–3: about **−4,600 lines** with no visible change (−17% of the renderer). After slice 7: raw `<button>` with >8 classes, hand-made dots/pills/empty states/overlays all at **0**. After slice 10: `fr2.cjs` and `fr.cjs` at 0 outside `fr.json`, the old migrations and the deliberate French test fixtures.
