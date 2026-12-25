# BananaBot 1.7 — Native Android (Kotlin + Jetpack Compose Material 3)

Standalone native Android application configured for **Android Studio**, **Android Emulator (`API 26–35`)**, and **Google Play Console internal testing (`.aab`)**.

## Architecture & Highlights
- **Single-Activity Jetpack Compose + Material 3 (`MainActivity.kt` + `MainViewModel.kt`)**:
  - Reactive `StateFlow<AppUiState>` backed by `Dispatchers.IO` / `Dispatchers.Default` coroutines and keyed `LazyColumn` feeds across all **14 native routes** (`HOME`, `DECK`, `CHAT`, `SNIPPETS`, `MEMES`, `SCRAPBOOK`, `FLAVOURS`, `DO_NOT_CLICK`, `BRAIN`, `EXPLORE`, `PROFILE`, `PUBLIC_PROFILE`, `ABOUT`, `SETTINGS`).
- **Zine-Core Design System (`ui/theme/`, `ui/components/`)**:
  - Authentic cream `#FFFBF2`, card `#F4EBDD`, banana `#F5CE42` / `#FFF3B0`, charcoal `#242321`, muted brown `#856B4F`, crisp `2.dp` borders & offset stamp shadows, 6 themes, paper mood presets, `MotionMode` respect, and `imePadding()` keyboard clearance.
- **Custom BananaBot Backend + Automatic Gemini Fallback (`BananaBotRemoteDataSource.kt`, `ChatRepository.kt`)**:
  - Streams `/api/chat/stream` (SSE) or calls `/api/chat`, and falls back cleanly to **Gemini (`gemini-2.5-flash`)** grounded by `LocalKbMatcher` whenever the custom backend is unreachable, times out, or returns `{ "fallback": true }`.
- **Firebase Auth & Cloud Firestore (`FirebaseRestDataSource.kt`)**:
  - Auto-reads project ID (`yodeling-plateau-b3zd3`), database ID (`ai-studio-remixbananabot17-80ae364b-6986-4530-a13f-072e9eba3224`), and Firebase client API key from `local.properties` or `../firebase-applet-config.json`, with clean offline local persistence when disconnected.
- **Hard-Coded Tele-MANAS (`14416`) Safety Guard (`SafetyGuard.kt`)**:
  - Deterministic crisis & prompt-injection guardrails run on every prompt/save/flavour and cannot be disabled, surfacing **Tele-MANAS (`14416` / `1-800-891-4416`)** with a 1-tap `ACTION_DIAL` action.

## Emulator & Play Console Internal Testing Setup
1. Open `/android` in **Android Studio Ladybug** (or newer) and allow Gradle 8.9 sync.
2. Copy `/android/local.properties.example` to `/android/local.properties` with your `sdk.dir` (and optional `BANANABOT_ENDPOINT`, `GEMINI_API_KEY`).
   - Android Emulator routes `10.0.2.2:3000` to your host machine's `localhost:3000`.
3. Run unit tests:
   ```bash
   ./gradlew testDebugUnitTest
   ```
4. Build for **Google Play Console Internal Testing**:
   - Copy `/android/keystore.properties.example` to `/android/keystore.properties` with your upload keystore credentials.
   - Generate a signed App Bundle (`.aab`):
     ```bash
     ./gradlew bundleRelease
     ```
   - Upload `app/build/outputs/bundle/release/app-release.aab` to Play Console → **Testing → Internal testing**.
