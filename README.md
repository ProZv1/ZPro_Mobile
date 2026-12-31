# ZPro Mobile → Native Android (Kotlin) — Phases 1–11

**All eleven phases are written, but the Android app has not been compiled or run.** Phases 10 and 11 were done out of order, before phase 7.

This is a **phased** conversion of the original Expo/React Native app to a native Android app
(Kotlin + Jetpack Compose + Room). The full source is ~1.4 MB of TS/TSX across 40+ UI components,
five screens, an OCR pipeline, LAN sync, AI integration, i18n, and theming — a genuine multi-week
rewrite for a team, so it's being built in checkable stages rather than as one unreviewable drop.

## What's in this phase

| Original | Converted to | Notes |
|---|---|---|
| `src/types/models.ts`, `theme.ts` | `data/model/*.kt` | String unions → exhaustive `enum class`es with `fromWire()` fallback parsing; interfaces → immutable `data class`es |
| `src/db/database.ts` | `data/db/ZProDatabase.kt` + `di/DatabaseModule.kt` | Hand-written `CREATE TABLE IF NOT EXISTS` SQL → Room `@Entity`/`@Database`, compile-time verified, WAL explicit, schema export turned on for future migrations |
| `src/db/repositories.ts` | `data/db/dao/*.kt` + `data/repository/*.kt` | Raw SQL strings + manual row-mapping → Room `@Dao` queries, most list/search methods now return `Flow` (auto-updating) instead of one-shot `Promise`s |
| `app_kv` workspace blob | `data/repository/WorkspaceRepository.kt` | SQLite KV table → Jetpack DataStore (atomic, non-blocking, `Flow`-native) |

## Why this is "optimized," concretely

- **Compile-time query safety.** Every `@Query` is checked against the real schema at build time; a
  renamed/typo'd column is a build failure instead of a runtime `null` (the original's biggest risk
  surface across ~20 hand-written SQL strings).
- **Reactive by default.** `observeSearch`, `observeRecent`, `observeEntriesForDate`, etc. return
  `Flow`, so Compose UI recomposes automatically after a mutation — no manual re-fetch dance.
- **Type-safe enums instead of string unions.** `MealType`, `TaskStatus`, `AccentColorKey`, etc. are
  real enums; invalid values can't silently flow through `JSON.parse` the way they could in TS.
- **Atomic upserts.** `@Transaction`-wrapped `upsertByBarcode` / `replaceAll` replace manual
  "check then insert-or-update" sequences that were two round-trips in the original.

## Phase 2 additions (`util/`, `backup/`)

| Original | Converted to | Notes |
|---|---|---|
| `utils/dateUtils.ts` | `util/DateUtils.kt` | Manual `Date` month/day-overflow checks → `java.time.LocalDate`, which gets leap years and month lengths right natively instead of via hand-rolled rollover comparisons |
| `utils/nutritionUtils.ts` | `util/NutritionUtils.kt` | Macro math is a straight port; `validateAndNormalizeNutritionPlan` (the untrusted-JSON-import sanitizer) ported against `kotlinx.serialization`'s `JsonElement` tree so a malformed import still gets field-by-field defaults instead of crashing |
| `components/habits/HabitCard.tsx`'s streak helpers | `util/HabitUtils.kt` | Pulled out into their own object since both analytics and the (future) habit card UI need them |
| `utils/analyticsUtils.ts` | `util/AnalyticsUtils.kt` | Straight port of the day/week/month/year/heatmap aggregation; mutable accumulator pattern kept close to the original since it's already a single tight pass per metric |
| `utils/backupService.ts` | `backup/BackupService.kt` | Three Expo modules (document-picker, file-system, sharing) collapse into one mechanism on Android — Storage Access Framework. This service owns read/write/parse against a `Uri`; the *picking* of that `Uri` via `ActivityResultContracts.CreateDocument`/`OpenDocument` is a UI-layer concern, built in phase 5 |

## Phase 3 additions (`ocr/`)

| Original | Converted to | Notes |
|---|---|---|
| `ocr/mlkitAdapter.ts` | `ocr/MlKitAdapter.kt` | The original's biggest chunk of code resolved *which* native module was linked at runtime (three different RN bridges, or none in Expo Go). On native Android, Google ML Kit is just a Gradle dependency that's always present, so this collapses to one direct, type-safe call — no "NOT_LINKED" state exists anymore |
| `ocr/labelImagePreprocessor.ts` | `ocr/LabelImagePreprocessor.kt` | `expo-image-manipulator`'s opaque native action pipeline → explicit `Bitmap`/`Matrix`/`ExifInterface` calls (EXIF-rotate, optional center-crop, downscale to the same 1600px cap, JPEG re-encode) — every step is inspectable Kotlin |
| `ocr/ocrLineReconstructor.ts` | `ocr/OcrLineReconstructor.kt` | Straight port — the bounding-box clustering algorithm is engine-agnostic, so the logic is unchanged |
| `ocr/nutritionLabelParser.ts` | `ocr/NutritionLabelParser.kt` | The full bilingual EN/AR regex parser (OCR noise hardening, kJ→kcal / Salt→sodium fallbacks, %DV exclusion, 8 micronutrient fields, 4P+4C+9F calorie sanity check) ported 1:1 — this is pure string/regex logic with no platform dependency, so nothing needed to change algorithmically |
| `ocr/visionOcrService.ts` | `ocr/VisionOcrService.kt` | `AsyncStorage` + `fetch` + `FormData` → DataStore + OkHttp (`MultipartBody` for the OCR.space path). Depends on a small `AiConfigProvider` interface rather than the real AI settings store, since that store is `aiService.ts`, ported in phase 4 — one `@Binds` line swaps in the real implementation later |
| *(implicit — scattered across screen components)* | `ocr/OcrPipeline.kt` | New: one orchestrator (preprocess → on-device ML Kit → cloud fallback only if ML Kit is empty → reconstruct → parse → normalize to per-100) so the UI phase gets a single suspend call instead of wiring four modules together itself |

## Phase 4 additions (`ai/`, `sync/`, `data/model/SyncModels.kt`)

| Original | Converted to | Notes |
|---|---|---|
| `services/lanSyncService.ts`'s ~120-line pure-JS SHA-256 | `sync/LanSyncService.kt::sha256Hex` | Collapses to one call to `java.security.MessageDigest.getInstance("SHA-256")` — the JVM has real crypto built in, so there's no bitwise Uint32 algorithm left to port at all. Biggest line-count reduction in the whole conversion for behavior-identical output |
| `canonicalStableStringify` / `computeWorkspaceContentHash` | `sync/LanSyncService.kt` | Ported onto `kotlinx.serialization`'s `JsonElement` sealed hierarchy instead of `Any?`/`typeof` checks; the original's `?? default` fallbacks (needed because its `AppState` type didn't guarantee fields existed at runtime) have nothing to port to, since the Kotlin `AppState` constructor already guarantees every field. **Caveat flagged in code**: JS renders whole-number doubles like `1.0` as `"1"`; a `formatJsNumber` helper reproduces that, but byte-for-byte hash parity with a real Desktop instance should be verified before relying on it for conflict detection |
| Pairing QR parsing, host sanitizing, `fetch`-based pull/push/probe | `sync/LanSyncService.kt` | Straight port; `fetch` + manual `AbortController` timeout → OkHttp with a configured client-level timeout |
| `services/aiService.ts` | `ai/AiService.kt` | `AsyncStorage` → DataStore; `fetch` → OkHttp; offline bilingual EN/AR intent fallback (switch-tab / log-calories / add-task / toggle-habit / daily-summary) ported 1:1 since it's pure regex logic. Also now implements phase 3's `AiConfigProvider` interface directly — the `OcrModule` `@Binds` line is updated accordingly, exactly as that phase's README called out |
| `speakTextSafe`'s `NativeModules.ExpoSpeech` probe | `ai/SpeechService.kt` | Android's `TextToSpeech` is a platform API always present on-device — no bridge module to probe for, so this is a direct wrapper instead of a defensive runtime check |

## Phase 5 additions (`ui/`) — read this one before judging completeness

This phase is genuinely the largest in scope (five screens, ~40 original components), so it's
built as a **working, navigable five-tab app wired to every real repository/service from phases
1–4** rather than a pixel-for-pixel port of every original component. What's really there vs.
scaled down, explicitly:

| Area | What's built | What's scoped down / deferred |
|---|---|---|
| **Theme** (`ui/theme/`) | Exact color port of all three palettes (`Palettes.kt`) via a `CompositionLocal` (`ZProTheme.palette`), since the app's 29-token custom palette has no 1:1 Material3 `ColorScheme` mapping — same approach the original used with its own `useTheme()` hook instead of OS theming | — |
| **Navigation** (`ui/nav/`) | Real 5-tab `NavigationBar` + `NavHost`, backed by a shared Activity-scoped `WorkspaceViewModel` so the active tab persists into the same `AppState` the original tracked | — |
| **Today's Focus** | Live `extractItemsForDate` pull from planner tables, calorie/macro ring from the real daily log, tap-to-cycle task status that writes back into the source table | — |
| **Habits** | Full list with real streak/rate via `HabitUtils`, tap-to-toggle today, add/delete habit | Weekly session-slot picker UI, habit editing, category icons — original had richer per-habit customization |
| **Nutrition** | Real food search (debounced via `flatMapLatest`) → log → today's log grouped by meal with macro ring, delete entries | **Starter 2-day/4-food plan, not the full 2,260-line 15-day plan** (`data/defaultNutritionPlan.ts` is hand-authored content, not app logic — flagged in `SeedDefaults.kt` as its own follow-up). No shopping list / budget screen yet (the math for it already exists in `NutritionUtils.computeBudgetSummary` from phase 2) |
| **Analytics** | Real `AnalyticsUtils.computeAnalyticsSnapshot` wired up: today/week/month/year/planner stats, a Canvas-drawn 7-day bar chart | The 52-week heatmap grid is computed (`yearStats.weeks`) but not yet rendered as a grid — currently summarized as text |
| **Planner** | All four table types (phase 8, below) | — |
| **AI Copilot chat screen** | Built in phase 10 (below) | — |
| **LAN Sync settings screen** | Built in phase 11 (below) | — |
| **OCR label-scan screen** | Built in phase 7 (below) | — |

## Phase 6 additions (i18n / RTL)

| Original | Converted to | Notes |
|---|---|---|
| `i18n/translations.ts` (1,270 lines, 546 EN/AR string pairs, nested object) | `res/values/strings_translations.xml` + `res/values-ar/strings_translations.xml` | Extracted programmatically (Node `eval` of the object literal → JSON → flattened to Android resource names, e.g. `tabs.planner` → `tabs_planner`) rather than hand-transcribed, to eliminate transcription error risk across 546 strings. Both files validated as well-formed XML, and the 12 strings using `{placeholder}` template syntax were converted to Android's positional `%1$s`/`%2$s` format specifiers (matched by placeholder *name*, not position, so a string where Arabic reorders the placeholders still comes out correct) |
| `i18n/I18nContext.tsx` (`language`, `isRTL`, `direction`, `rowDirection`, `textAlign`, `AsyncStorage` persistence) | `ui/i18n/LocaleController.kt` | The original hand-maintained `isRTL`/`rowDirection`/`textAlign` as separate derived fields and threaded a `row-reverse` flag through components, because React Native doesn't mirror layouts automatically. `AppCompatDelegate.setApplicationLocales()` is Android's real per-app-language API: it persists the choice itself (no manual `AsyncStorage` key needed) and Compose derives `LocalLayoutDirection` from it automatically, so a plain `Row`/`Modifier.padding(start=, end=)` already mirrors for Arabic with no flag to pass around |
| — | **Wired end-to-end as proof**, not just resource files sitting unused: bottom nav tab labels (`tabs_*`) and all five screens' headline titles (`tabTitles_*`) now read from `stringResource(...)`, and the Habits empty-state and Planner empty-state copy use their real original keys too | |

**What's not done**: only the nav bar + five headline titles were switched to `stringResource` as the end-to-end proof above. The remaining in-screen copy across all five screens (button labels, dialog text, placeholders, etc.) is still the literal English I wrote while building phase 5, not yet swapped to the 546 ported keys — that's mechanical, repetitive work (find each hardcoded string, find or add its matching key, replace), not a design decision, and is listed as its own item in the handoff below.

## Phase 7 additions (`ui/ocrscan/`)

| Original | Converted to | Notes |
|---|---|---|
| `components/nutrition/OcrLabelScannerView.tsx` | `ui/ocrscan/OcrScanScreen.kt` + `OcrScanViewModel.kt` | Full-screen `ocr_scan` route, opened by the small scan button beside the Nutrition add button. Camera, gallery, pasted text, OCR.space key, per-field confidence, dismissible notices, per-100 toggle |
| `expo-camera` preview | `ui/ocrscan/LabelCamera.kt` | CameraX `ImageCapture`; the temp photo is deleted after the scan |
| `OcrRawTextModal.tsx` | Expandable "View Raw OCR" section | Raw text and rebuilt rows; no matched-row highlighting |
| `FoodFormModal.tsx` + quantity picker | Review and log steps in the same screen | Only what the scan flow needs. Logging uses `FoodLogEntry.fromFood`, as Nutrition does |
| Form rules | `ui/ocrscan/OcrReviewForm.kt` | Plain Kotlin: validation, per-100 conversion, mismatch check |

**Fix to phase 3:** the original tries cloud OCR first when a key is set; the port used it only if ML Kit returned nothing. ML Kit's Latin recognizer can't read Arabic, so an Arabic label would rarely reach the cloud. `OcrPipeline` now follows the original order. **This means label photos are uploaded whenever an AI or OCR.space key is set**, including a key added for chat. The screen says so.

**Changes from the original**

- Calories, protein, carbs and fat must be filled in before saving (0 is allowed), so a missed field isn't saved as zero.
- All eight micronutrients are editable. The macro-mismatch banner follows your edits.
- "Normalize /100g" converts the values currently in the fields. Switching it off restores the values from before, discarding edits made while it was on (name and brand are kept).
- You enter the amount eaten in g or ml, not a number of servings.

**Not ported:** Rotate 90° and Crop Label buttons, the barcode field and barcode attachment (there is no barcode scanner yet), haptics.

**Still open**

- The Android code has not been compiled or run. The label parser and `OcrReviewForm` were compiled with Kotlin 2.0.21 (small stubs for app types) and run on sample English and Arabic text.
- On-device OCR reads Latin script only. Arabic photos need a key.
- The OCR.space key is stored unencrypted in app-private storage.
- A label with both per-100 and per-serving columns takes the first number on each row. Check the values.

**To check on a device:** allow and deny the camera; scan an English label, then an Arabic one with a key; paste a label; save, log, and confirm it appears in Nutrition; check the two Nutrition buttons don't overlap the sync and AI buttons.

## Phase 10 additions (`ui/aichat/`)

| Original | Converted to | Notes |
|---|---|---|
| `components/ai/AiCopilotModal.tsx` | `ui/aichat/AiChatScreen.kt` + `AiChatViewModel.kt` | Full-screen `ai_chat` route instead of a bottom sheet. Welcome message, quick chips, action badges, loading spinner and error bubble ported. The thread lives in an Activity-scoped ViewModel, so it survives closing the chat but not process death (as in the original) |
| AI settings panel inside that modal | Same screen, gear icon | Provider (Groq/OpenAI/Custom), API key, model, base URL, spoken-reply toggle. The original keeps AI settings here, not in `TopUtilitiesSheet`, so no shared Utilities screen was built |
| `executeToolActions` | `AiChatViewModel.execute` + `AiActions.kt` | All five actions write to the same repositories as the tab screens |
| `shell/AiFloatingButton.tsx` | FAB in `ui/nav/ZProNavGraph.kt` | On all five tabs, stacked above the screens' own add buttons |

**Changes from the original**

- A command that can't run now says so (no planner table, unknown habit, bad calorie value). The original's offline replies claimed success regardless. A fresh install has no tables or habits, so this is easy to hit.
- Add-task prefers the Classic Schedule table (the only type the planner screen shows so far) and today's row, not simply the first row.
- Online mode: the system prompt now lists each action's payload keys, the context includes habit ids, and habits can also be matched by name.
- Offline "log 350 calories eggs" no longer names the food "ories eggs" (regex order in `AiService`).
- At most five distinct actions run per reply.
- The workspace snapshot is read once per send rather than held in a `combine` flow.
- A reply that arrives after the chat is closed still applies its actions, but doesn't speak or switch tabs.
- Manifest: added the TTS `<queries>` entry (needed on Android 11+) and `adjustResize` for the keyboard.

**Build fixes to earlier phases** (each would have stopped the build)

- Added the Compose compiler plugin that Kotlin 2.0 requires; removed the old `composeOptions` block.
- Added the missing `mipmap/ic_launcher` (the original `assets/icon.png`, resized).
- Added the missing `padding` import in `ZProNavGraph.kt`.

**Still open**

- Not compiled or run: no Kotlin compiler or Android SDK here, and no tests were added.
- No Gradle wrapper is included; Android Studio can generate one.
- The API key is stored unencrypted in the app's private DataStore (the original used AsyncStorage).
- Only tabs, headlines and the chat screen use string resources. `MainActivity` is a `ComponentActivity`, so in-app language switching likely won't apply below Android 13 (no UI calls it yet).

**To check on a device:** send "log 350 kcal eggs" and confirm it appears in Nutrition; add a planner table, then "add task test"; try the keyboard and spoken replies; try one online request with your own key.

## Phase 11 additions (`ui/lansync/`, `sync/LanSyncCoordinator.kt`)

| Original | Converted to | Notes |
|---|---|---|
| `components/shell/LanSyncModal.tsx` | `ui/lansync/LanSyncScreen.kt` + `LanSyncViewModel.kt` | QR pairing, manual entry, sync/pull/push/ping, auto-sync switch, unpair, conflict chooser. Opened by the sync button above the AI button (there is no Utilities screen yet) |
| `expo-camera` scanner | `ui/lansync/QrScanner.kt` | CameraX + ML Kit barcode scanning |
| `context/SyncContext.tsx` | `sync/LanSyncCoordinator.kt` | Includes auto-sync after local edits and on app resume, while the app is running |
| `AsyncStorage` config and client id | `data/repository/LanSyncRepository.kt` | DataStore |

**Fixes to earlier phases that sync depended on**

- Enums serialized as `NOT_STARTED`, `DARK` and so on instead of the Desktop values (`not_started`, `dark`). Fixed with `@SerialName`; `@JsonNames` keeps data saved by earlier builds readable. This also changes backup export to the correct format.
- Absent optional fields were sent as `null`, and very small decimals were written as `3.0E-4`. Both would have changed the content hash.
- An unreadable Desktop workspace was treated as "Desktop is empty", which could lead to overwriting it. It is now an error.
- Added `usesCleartextTraffic="true"` (Desktop sync is plain HTTP), as the Expo plugin `withLanCleartext.js` did. It applies to the whole app.
- `WorkspaceViewModel` now follows changes made by a pull, so the theme updates.

**Changes from the original**

- Change detection compares each side with its own last-synced hash (new `lastLocalHash` field), so conflict detection no longer needs the two apps to hash identically.
- Food, log and goal edits count as local changes. The original only watched the workspace.
- Pull asks for confirmation. Auto-sync pauses while a conflict is waiting for a choice.
- The conflict card shows no "last edited" time for the phone, because the app doesn't record one.

**Limits**

- Not compiled or run, and not tested against ZPro Desktop. The Desktop server source wasn't in the uploads, so the request and response shapes come from the original mobile client.
- As in the original, a pull replaces the phone's foods and logs only if the phone has no foods or Desktop has more logs. When that happens, entries only on the phone are lost.
- Fields Desktop has that this app doesn't model are dropped on the next push.
- The pairing code is stored unencrypted in app-private storage.

**To check with Desktop** (keep a copy of `zpro-data.json` first): pair; Sync Now; edit on one side and sync; edit both sides and confirm the conflict card appears; after a push, open Desktop and check task statuses, colours and theme.

## Phase 8 additions (planner table types)

| Original | Converted to | Notes |
|---|---|---|
| `AppDataContext.tsx` table operations and `buildTableFromTemplate` | `util/PlannerOps.kt` | Pure `AppState -> AppState` functions; one ViewModel for all types |
| `AddTableModal`, `ColumnEditorModal`, `TaskEditorModal`, `EventTagPickerModal` | `ui/planner/PlannerDialogs.kt` | Dialogs instead of bottom sheets |
| `PlannerTableCard`, `ClassicScheduleCard`, `RollingDeadlinesCard` | `ui/planner/PlannerScreen.kt` + `PlannerRows.kt` | All tables in one vertical list. The original lays cycle and weekly tables out as side-by-side subject columns |
| Roll-forward on load and resume | `util/DayRefresh.kt` | At launch, on resume, and every minute while the planner is open |

- **Types:** Cycle (steps 1–6, add, relabel, delete), Weekly Overview (one row, no dates), Rolling 7-Day (tags, per-event status, custom coloured tags), Classic (with Reset Dates).
- **Table actions:** rename, collapse, clear, delete; add, rename, recolour and delete subject columns.
- **Cycle dates:** `PlannerRow.date` is a step label there and is never passed to `normalizeRowDate`, which would read "3" as the 3rd of the month.
- **Changes:** a new step is numbered after the highest existing one, so deleting can't create duplicates. New Classic tables use the original's six subjects.
- **Fix to phase 5:** `selectedFocusDate` was set at install and never updated, so Today's Focus stayed on that day. It now moves to today.
- **Not ported:** moving tables, columns or rows, editing a row's date or day label, progress bars and animations.

## Phase 9 additions (15-day plan)

| Original | Converted to | Notes |
|---|---|---|
| `data/defaultNutritionPlan.ts` | `data/seed/FullNutritionPlan.kt` | Generated by script: 17 foods, 15 days, 222 meal entries, 17 shopping items. Compiled and compared field by field with the original: identical |
| `seedData.ts::createInitialTrackedFoods` | `SeedDefaults.kt` | **Was never ported.** The Food Library now gets the plan's 17 foods when it is empty |

- A workspace still holding the old starter plan is upgraded at launch. Any other plan is left alone.
- `createStarterNutritionPlan()` is kept, but no reset button exists yet.
- **No screen shows the plan yet.** It is stored, backed up and synced; the Nutrition screen shows only the food log.
- As in the original, seeded foods mean that pulling from Desktop replaces the phone's foods only if Desktop has more log entries.
- A library that already has any food (for example from a label scan) is not seeded.

## Checks for phases 8 and 9

`PlannerOps`, the day refresh and the plan were compiled with Kotlin 2.0.21 (with stubs for annotated models) and tested. The Compose screens have not been compiled.

**To check on a device:** create each table type; add, edit and delete tasks; tag a rolling cell and confirm it appears in Today; change the device date and reopen; search "شوفان" under Log food.

## Remaining work

1. A screen for the 15-day plan, and the shopping/budget screen (`NutritionUtils.computeBudgetSummary` has the math)
2. Wire the remaining string resources (planner tags, status chips and table descriptions are partly English)
3. Analytics 52-week heatmap grid

## Build note

This module was generated and reviewed in-session but **not compiled** (no Android SDK/Gradle
network access in this environment). Open it in Android Studio and let Gradle sync; flag anything
that doesn't resolve and I'll fix it immediately.
