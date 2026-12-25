# ZPro Mobile (Expo SDK 52 / React Native)

Offline-first mobile workspace unifying **ZPro Desktop** (Study Planner, Today's Focus, Habit Tracker, 15-Day 3,500 kcal Egyptian Arabic Bulk Nutrition Studio, Analytics, AI Copilot) and the **Nutrition Tracker** (indexed Food Library, Food Log, History, Offline Barcode Scanner, On-Device ML Kit Label OCR), tuned for 90Hz smooth UI-thread animations.

## Completed Parts

### Part 1 — Mobile App Shell, 3-Theme Engine & Bilingual RTL UI
- 3-way theme switcher persisted via AsyncStorage: **Dark**, **B&W Pure OLED (`#000000`, zero chromatic color leakage)**, and **Light**
- Instant **English (LTR)** & **Arabic (`عربي`, RTL)** switching with automatic layout mirroring
- Keep-alive 5-tab navigation shell (`Planner`, `Today`, `Habits`, `Nutrition`, `Analytics`)
- Floating bottom dock with spring animations, haptics, Top Utilities bottom sheet, and persistent AI Copilot FAB
- Direct-download Android APK GitHub Actions workflow (`.github/workflows/build-android-apk.yml`) — zero Android Studio required

### Part 2 — Offline SQLite Engine, Canonical Models & JSON Backups
- **SQLite WAL database** (`src/db/database.ts`, `src/db/repositories.ts`, `SCHEMA_VERSION = 1`, `PRAGMA journal_mode = WAL`, `PRAGMA foreign_keys = ON`) with **4 tables**:
  1. `app_kv` — stores canonical serialized workspace `AppState` (tables, habits, 15-day nutrition plan, focus date, event tag choices)
  2. `tracked_foods` — indexed offline food library (`barcode`, `name`, `created_at` indexes + micronutrients JSON)
  3. `food_log_entries` — date-indexed snapshotted food log entries (`log_date`, `logged_at`)
  4. `daily_macro_goal` — singleton (`id = 1`) daily calorie/protein/carbs/fat macro targets
- **Strict Metric Nutrition Units** (`src/utils/nutritionUtils.ts`): `normalizeMetricUnit()` enforces grams (`جم`) and milliliters (`مل`) only
- **Bundled 15-Day 3,500 kcal Arabic Nutrition Plan** (`src/data/defaultNutritionPlan.ts`) & Demo Seed Data (`src/data/seedData.ts`)
- **Centralized State Store** (`src/context/AppDataContext.tsx`) with debounced SQLite auto-persistence & JSON Backup/Restore (`src/utils/backupService.ts`)

### Part 3 — Live Local Wi-Fi (LAN) Sync Engine (Desktop ↔ Mobile)
- **Zero-Cloud Bidirectional LAN Sync** (`src/services/lanSyncService.ts`, `src/context/SyncContext.tsx`, `src/types/sync.ts`)
- **Deterministic SHA-256 Content Hashing** matching ZPro Desktop (`electron/main.cjs`) bit-for-bit across `version`, `theme`, `eventTagChoices`, `tables`, `habits`, and `nutrition`
- **QR Code & Manual Pairing UI** (`src/components/shell/LanSyncModal.tsx`):
  - Scan Desktop's QR code via `expo-camera` (`CameraView`) or enter Desktop LAN IP, Port (`47831`), and Pairing Code manually
  - Live `syncState` (`offline` / `searching` / `connected` / `syncing`) wired into `TopBar` and `TopUtilitiesSheet`
  - Auto-Sync on changes & app resume with bounded cooldown echo suppression, manual **Sync Now**, **Pull Desktop**, **Push Mobile**, **Test Ping**, and **Unpair**
  - **Explicit Conflict Resolution UI** when both Desktop and Mobile changed since last sync (**Use Desktop** / **Use Mobile** / **Cancel**)
- **Android 9–16 LAN Cleartext HTTP Support**: Expo config plugin `./plugins/withLanCleartext.js` enables `android:usesCleartextTraffic="true"` in generated release APKs

### Part 4 — Nutrition Studio: 90Hz Animated Progress Rings, 7/15-Day Calendar & Arabic RTL Meal Cards
- **Nutrition Sub-Tab Strip** (`src/components/nutrition/NutritionSubTabs.tsx`): active **Plan / الخطة** tab + clean navigation hooks for **Log** (Part 5), **Foods** (Part 5), **Scan** (Part 6), and **Budget** (Part 7)
- **90Hz UI-Thread Progress Rings** (`src/components/nutrition/NutritionRingsCard.tsx`): built with `react-native-svg` + `react-native-reanimated` (`useAnimatedProps`) — large Calories ring + 3 side-by-side Protein/Carbs/Fat rings (`جم`), toggleable Day Plan vs My Goal target comparison, 1-tap Mark Day Complete / Clear Day, and 100% pure grayscale rendering in `bw-dark`
- **Customizable 7/15-Day Calendar & Day Management** (`src/components/nutrition/NutritionCalendarStrip.tsx`, `src/components/nutrition/DaySwapModal.tsx`): toggleable 7-day / 15-day views with real calendar dates, auto-scrolling active day strip, editable Start Date (presets + validated `YYYY-MM-DD`), inline editable active day title, and full **Swap / Move / Copy Day** sheet with overwrite confirmation
- **Expandable Arabic RTL Meal Cards & Entry Editor** (`src/components/nutrition/MealAccordionCard.tsx`, `src/components/nutrition/MealEntryRow.tsx`, `src/components/nutrition/MealEntryEditorModal.tsx`): all 4 meal categories (`الإفطار`, `الغداء`, `العشاء`, `سناكس`), smooth Reanimated expand/collapse transitions, smart `hasArabicText()` RTL alignment, haptic checkboxes with strikethrough, strict `جم`/`مل` unit pills, tap-to-edit quantity steppers (`±5`/`±10`/`±25`/`±50`) + notes + delete, and searchable **Add Meal Item** picker with live macro preview

### Part 5 — Offline Food Log, Snapshotted History, Food Library & Daily Macro Goals
- **Food Log & Snapshotted History (`src/components/nutrition/FoodLogView.tsx`, `LogEntrySwipeRow.tsx`)**:
  - Toggleable **Daily Log** / **History** mode inside the Nutrition **Log** sub-tab
  - Date navigation bar (`Prev / Next / Jump to Today`) synced with `activeLogDate` in SQLite
  - Animated Reanimated macro progress bars (`calories`, `protein`, `carbs`, `fat`) vs singleton `daily_macro_goal` (`id = 1`)
  - 4 meal sections (`الإفطار`, `الغداء`, `العشاء`, `سناكس`) with pure grayscale side stripes in `bw-dark`

### Part 6 — 100% Offline Barcode Scanner & On-Device Nutrition Label OCR Pipeline
- **Scan Hub (`src/components/nutrition/ScanHubView.tsx`)**:
  - Activates the **Scan** sub-tab (`P6` badge removed; `P7` remains on **Budget**)
  - Segmented **Barcode ↔ Label OCR** mode switcher + quick jumps to **Daily Log** & **Food Library**
  - Seamless `pendingBarcode` handoff from Barcode Not Found → Label OCR → prefilled `FoodFormModal` → `QuantityPickerModal`
  - Wired from `FoodLogView`, `AddFoodToLogModal`, and `FoodLibraryView` scan buttons
- **100% Offline Barcode Scanner (`src/components/nutrition/BarcodeScannerView.tsx`)**:
  - Reuses `expo-camera ~16.0.18` (`CameraView` with `barcodeScannerSettings` for `ean13`, `ean8`, `upc_a`, `upc_e`, `code128`, `code39`, `code93`, `itf14`, `codabar`, `qr`)
  - Reanimated 90Hz scan line + corner reticle (100% pure monochrome in `bw-dark`, zero chromatic color leakage)
  - Torch toggle, Pause/Resume, Manual Barcode Entry bar, camera permission request + `Linking.openSettings()` fallback
  - Debounced haptics + offline SQLite lookup via `findTrackedFoodByBarcode()`, Match / Not Found cards, and Recent Scans persisted in `app_kv` (`SCHEMA_VERSION = 1` unchanged)
- **Modular Pure-TS OCR Pipeline (`src/utils/ocr/`)**:
  - `types.ts`, `mlkitAdapter.ts` (safe runtime adapter without static `require()` crashes), `labelImagePreprocessor.ts` (aspect-safe `1600px` max width JPEG compression via `expo-image-manipulator` + temp file cleanup via `expo-file-system`), `ocrLineReconstructor.ts` (bounding-box vertical overlap row clustering & LTR/RTL segment preservation), `nutritionLabelParser.ts` (bilingual EN/AR regex parser, Arabic-Indic digits, comma decimals, `O`/`l` numeric confusables, `%DV` exclusion, dual `kJ/kcal` safety, `Salt→sodiumMg` fallback, exact 8 `Micronutrients`, strict `جم`/`مل` normalization, per-field confidence & `4P+4C+9F` sanity check)
- **Label OCR UI & Raw Viewer (`OcrLabelScannerView.tsx`, `OcrRawTextModal.tsx`)**:
  - Live `CameraView` framing guide, Gallery Import (`expo-image-picker`), and **Paste Raw Text** parser mode
  - Parsed Review Card with confidence pills, conversion/mismatch notices, detected micronutrients, **Review & Save in Food Form**, and **View Raw OCR** (toggleable **Table Rows** vs **Raw Text** with monochrome-safe matched-row highlights)
- **Added SDK 52 Packages (CI-Safe for GitHub Actions APK Builds)**:
  - `expo-image-picker ~16.0.1` (with plugin in `app.json`)
  - `expo-image-manipulator ~13.0.5`
  - *Note on native ML Kit:* To keep GitHub Actions `./gradlew assembleRelease` green with `newArchEnabled: true` out of the box, `mlkitAdapter.ts` probes optional native modules at runtime (`globalThis.__ZPRO_MLKIT_RECOGNIZER__` / `NativeModules`). Install `@infinitered/react-native-mlkit-text-recognition` in a custom dev build if you want live binary OCR on-device; camera framing, gallery import, and Paste Text parsing work immediately.

### Part 7 — Nutrition 15-Day Overview, Shopping & Budget, Plan Food DB & Full Data Reset
- **Budget Hub (`src/components/nutrition/BudgetHubView.tsx`)**: activates the **Budget** sub-tab (`'P7'` badge removed — all 5 Nutrition sub-tabs are now live!) with segmented switcher (**Overview ↔ Shopping ↔ Plan DB**) and double-confirmed **Reset 15-Day Plan** / **Full App Data Reset** controls
- **15-Day Overview (`PlanOverviewCard.tsx`)**: aggregate meal completion bar, average daily kcal/P/C/F cards (`جم`), and interactive day-by-day status strip tapping straight back to that day in the **Plan** tab
- **Shopping & Budget (`ShoppingBudgetView.tsx`)**: editable **currency** & **budget cap**, animated monochrome-safe budget progress bar, `purchased` & `inHomeStock` toggles with net-to-buy cost calculation, search/filters (`All`, `To Buy`, `In Stock`, `Purchased`), and Add/Edit/Delete shopping items
- **Plan Food DB (`PlanFoodDbView.tsx`)**: browse, search, add, edit, and delete the 15-day plan's `foods[]` (`food-*`) with strict `جم`/`مل` toggle, macros per 100 `جم`/`مل`, 15-day total consumption pills, and reference-count deletion warnings

### Part 8 — Planner: Cycle 1–6 & Weekly Overview Master Backlog Tables
- **Live Planner Screen (`src/screens/PlannerTabScreen.tsx`)**: table summary bar, **New Table** modal, full live rendering for `cycle` & `weekly_overview` tables, and clean `P9` teaser cards for `rolling_deadlines` & `classic_schedule`
- **Modular Backlog Components (`src/components/planner/`)**:
  - `PlannerTableCard.tsx` — collapsible table card with Rename, Move Up/Down, Clear Content, Delete, animated completion progress bar, custom subject columns (`palette.accents`, strictly grayscale in `bw-dark`), horizontal scrolling lanes, Add Step Row (for Cycle), and tap-to-cycle **animated strikethrough task statuses** (`not_started` → `in_progress` → `finished`)
  - `AddTableModal.tsx` — create `cycle` or `weekly_overview` tables (shows `P9` tags on `rolling_deadlines` & `classic_schedule`)
  - `ColumnEditorModal.tsx` — add, rename, recolor (theme-aware swatches), or delete subject columns
  - `TaskEditorModal.tsx` — create, edit, change status, or delete tasks inside any row+column cell

### Part 9 — Planner: Rolling 7-Day Deadlines & Classic 7-Day Schedule (All 4 Table Types Live)
- **`RollingDeadlinesCard.tsx`**: auto-rolling 7-day deadline grid (Row 1 = Today) with subject columns, color-coded event tag chips (grayscale in `bw-dark`), Rename/Collapse/Move/Clear/Delete controls
- **`EventTagPickerModal.tsx`**: toggle Quiz/Assignment/Project & custom `EventTagChoice` tags per cell, cycle event status, delete entries, create/delete custom event tags
- **`ClassicScheduleCard.tsx`**: 7-day schedule table with Date/Day labels, daily tasks with animated strikethrough statuses, and **1-click Reset Dates** button (`resetClassicScheduleTable`)
- **`AddTableModal.tsx` & `PlannerTabScreen.tsx`**: all 4 table types (`cycle`, `weekly_overview`, `rolling_deadlines`, `classic_schedule`) are now 100% live

### Part 10 — Today's Focus Aggregator & Full Habit Tracker
- **`src/screens/TodayTabScreen.tsx`**: date switcher (`Prev / Today / Next`) synced with `selectedFocusDate`, live **Nutrition & Habits** quick summary cards, and aggregated tasks & event deadlines from `extractItemsForDate()` with tap-to-cycle status (`not_started` → `in_progress` → `finished`)
- **`src/screens/HabitsTabScreen.tsx` & `src/components/habits/`**:
  - `HabitCard.tsx` — 4-session daily grid (`morning`, `afternoon`, `evening`, `night`), 7-day dots strip, live streak counter (`computeHabitStreak`), Up/Down reorder, tap-to-edit
  - `HabitFormModal.tsx` — create, edit, or delete habits (`name`, `category`, `palette.accents` swatch, `daily`/`weekly`, weekly target 1–7)

### Part 11 — Analytics: 4-Timeframe Engine & Theme-Aware Visual SVG Charts
- **`src/utils/analyticsUtils.ts`**: 4-timeframe engine (`day`, `week`, `month`, `year`) aggregating calories vs `dailyMacroGoal`, habit consistency & 4-session breakdown, active streaks, and study planner completion across all 4 table types & subjects
- **`src/components/analytics/BarChartSvg.tsx`**: lightweight `react-native-svg` bar chart with optional dashed target line (100% pure monochrome in `bw-dark`)
- **`src/screens/AnalyticsTabScreen.tsx`**: all 5 main tabs (**Planner**, **Today**, **Habits**, **Nutrition**, **Analytics**) are now 100% live!

### Part 12 — Bilingual EN/AR AI Copilot with Workspace Tool-Calling & Voice Adapter (12 / 12 COMPLETE!)
- **`src/services/aiService.ts`**: BYOK provider config (`Groq`, `OpenAI`, `Custom` — stored locally in AsyncStorage, zero hardcoded keys), live workspace context summarizer, offline bilingual EN/AR intent fallback, OpenAI-compatible chat + structured `<ACTIONS>` tool-calling (`add_task`, `toggle_habit`, `log_calories`, `switch_tab`, `daily_summary`), and runtime-safe TTS adapter (`speakTextSafe`)
- **`src/components/ai/AiCopilotModal.tsx`**: full EN/AR chat thread, quick-action chips, live tool-execution badges, BYOK Settings drawer, and TTS toggle
- **`src/components/shell/AiFloatingButton.tsx`**: persistent AI FAB wired straight to `<AiCopilotModal />`

**All 12 / 12 parts of ZPro Mobile are complete and ready to build via GitHub Actions APK workflow!**
  - **90Hz UI-thread swipe-to-delete** (`Gesture.Pan()` + Reanimated spring snap-back + RTL-aware swipe direction + confirmation dialog) reused across both Daily Log and date-grouped History
- **Quick Add & Direct Metric Quantity Picker (`AddFoodToLogModal.tsx`, `QuantityPickerModal.tsx`)**:
  - Instant search across SQLite `tracked_foods` (name, brand, barcode) + recently added list + quick hooks for **New Food** and **Scan / OCR (Part 6)**
  - Direct metric amount entry (`جم` / `مل`), quick multiplier chips (`0.5×`–`2×`), delta step chips (`±10` / `±25` / `±50`), live macro & micronutrient preview, and edit/delete support
- **Offline Food Library & Full Food Form (`FoodLibraryView.tsx`, `FoodFormModal.tsx`)**:
  - Searchable alphabetical SQLite library with live filters (`All`, `Custom`, `Barcode`, `Micros`), quick-log `+` button per row, and tap-to-edit
  - Complete create/edit Food Form with strict `جم`/`مل` toggle, optional barcode/brand/serving description, `Auto kcal (4/4/9)` calculator, and collapsible 8-field **Optional Micronutrients** (`fiber`, `sugar`, `sodium`, `potassium`, `vitaminA`, `vitaminC`, `calcium`, `iron`)
- **Editable Daily Macro Goals (`MacroGoalModal.tsx`)**:
  - Quick presets (`Bulk`, `Maintain`, `Cut`), live macro energy split bar, `Match kcal` helper, and direct SQLite persistence via `GoalRepository.updateGoal()`

## Quick Start

```bash
cd zpro-mobile
npm install
npx expo start
```

### Android Release APK (No Android Studio Required)
Push to `main` on GitHub — `.github/workflows/build-android-apk.yml` automatically runs TypeScript checks, `expo prebuild`, Gradle `assembleRelease`, and publishes **ZPro-Mobile.apk** to GitHub Releases.
