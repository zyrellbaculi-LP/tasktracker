# TaskTracker — Additional Feature: First-Run Welcome & Profile Setup

> **For Claude Code:** This adds to `plan.md`. Build it as **Phase 11** on top of the existing app, reusing its theme tokens, components, IPC style and motion conventions. The reference screenshots are `docs/mockups/08`–`10`. The avatar artwork is in `resources/avatars/*.svg` (both come with this file). Match the mockups closely. Where this file and a mockup disagree, this file wins.

---

## 1. Summary

A freshly installed build has no welcome screen. Add a **one-time onboarding flow** that runs on first launch:

| Step | Content | Required? |
|---|---|---|
| 1 | **Username** | **Mandatory.** The user can't continue without one. |
| 2 | **Profile picture**: choose 1 of 5 animal avatars, or upload a photo | **Skippable** |
| 3 | **All set**: confirmation, then go to Today | — |

| File | Screen |
|---|---|
| `docs/mockups/08-welcome-1-username.png` | Step 1, username |
| `docs/mockups/09-welcome-2-avatar.png` | Step 2, avatar picker (Cat selected) |
| `docs/mockups/10-welcome-3-done.png` | Step 3, all set (Panda chosen) |

Live interactive canvas (owner only): https://claude.ai/artifact/RpaBSUbtBwTBnowszyYCbX (the "First-run welcome" row)

---

## 2. When the flow shows

- **Show it** on startup when no username is saved: `profile.username` is missing or empty after trimming.
- When it finishes, save the profile and set `onboarding.completedAt`. **It never shows again.**
- **Existing installs** that already have a username skip it. Add a migration that sets `onboarding.completedAt` when a username exists.
- If the app is closed partway through, it starts again at Step 1 next time, with any typed name restored from a draft in memory if that's easy. Nothing is saved until Step 1 is valid.
- While onboarding is active: **hide the header tabs** (Today / History / Account), disable `Ctrl+1/2/3` and other shortcuts, and keep the **tray "Log a task…"** item disabled.
- If the app was started with `--hidden` (launch at startup) and onboarding isn't done, **show the window anyway**.

---

## 3. Data changes

### 3.1 Settings
Replace the old `profile.avatar` value (a data-URL string or `null`) with a tagged object:

```ts
type Avatar =
  | { kind: 'animal'; id: AnimalId }            // 'cat' | 'shiba' | 'panda' | 'fox' | 'bunny'
  | { kind: 'image'; dataUrl: string }          // 256×256 PNG data URL (cropped circle)
  | null;                                       // no picture → show initial

type AnimalId = 'cat' | 'shiba' | 'panda' | 'fox' | 'bunny';
```

| Key | Default | Notes |
|---|---|---|
| `profile.username` | *(none)* | Required. Trimmed, 1–40 chars. The old default `"User"` is removed. |
| `profile.avatar` | `null` | The `Avatar` type above |
| `onboarding.completedAt` | `null` | ISO timestamp, set when Step 3 is reached |

### 3.2 Migration (`PRAGMA user_version` + 1)
- If `profile.avatar` is a string (an old data URL), convert it to `{ kind: 'image', dataUrl }`.
- If `profile.username` exists and isn't empty, set `onboarding.completedAt = now`.
- If `profile.username` is the old default `"User"` **and** no tasks exist, treat it as unset, so onboarding shows.

### 3.3 IPC additions
```ts
onboarding: {
  status(): Promise<{ needed: boolean }>;
  complete(input: { username: string; avatar: Avatar }): Promise<void>; // validates, saves profile, sets completedAt (one transaction)
}
profile: {
  pickImage(): Promise<string | null>; // native open dialog (png/jpg/jpeg/webp, ≤10 MB) → returns file as data URL for the crop dialog
}
```
- Validate with zod in the main process. The username must not be empty after trimming and must be ≤40 chars, with control characters stripped. The `dataUrl` must be `data:image/png;base64,…` and ≤ 1 MB.

---

## 4. Shared avatar component

Create `components/Avatar.tsx`, used **everywhere** an avatar appears: the header pill, Account, Welcome and the PDF report header.

```tsx
<Avatar avatar={settings.profile.avatar} name={username} size={34} />
```
- `kind: 'animal'` renders the matching SVG from `resources/avatars/<id>.svg`. Import them as React components with `vite-plugin-svgr`, or inline them in `components/avatars/*.tsx`. Each SVG is already a full circle with its own pastel background (viewBox `0 0 100 100`).
- `kind: 'image'` renders an `<img>` in a circle (`object-fit: cover`).
- `null` renders the **initial**: the first letter of the username in uppercase, on an `--ac` circle with `--acx` text in Space Grotesk 700, at about 45% of the circle's size.
- Always `border-radius: 50%; overflow: hidden`. An `aria-label` describes the picture, e.g. "Panda avatar" or "Profile picture".

### 4.1 The five animals (`resources/avatars/`)
| id | Label | Background |
|---|---|---|
| `cat` | Cat | `#FFE3C2` |
| `shiba` | Shiba | `#FFF0D6` |
| `panda` | Panda | `#D7F2E0` |
| `fox` | Fox | `#FFE0D1` |
| `bunny` | Bunny | `#E6E1FF` |

These are original artwork made for this app. Keep them as they are and don't recolour them per theme.

### 4.2 Account screen update
In **Account → Your profile**, the camera button opens an **"Change picture"** popover. It holds the same 5 animal tiles, an **Upload photo** tile and a **Remove picture** option (which goes back to the initial). Reuse the `AvatarPicker` component from Step 2 (section 5.3).

---

## 5. Screen spec

Window as usual (1280×800, custom 36px title bar). **No app header or tabs** on these screens. Use the user's theme tokens; on a fresh install that's **Indigo dark**. The mockup hex values map to the tokens: `#0E1120` = `--bg`, `#161A2C` = `--sf`, `#1F2440` = `--sf2`, `#2C3252` = `--bd`, `#7C8CFF` = `--ac`, `#A3A9C8` = `--mt`, `#FF7A85` = `--er`, teal/amber = `--co`/`--as`.

### 5.1 Layout
- **Left brand panel** (500px wide, `--sf` background, right border `--bd`, padding 56/52/40, column gap 28):
  - **Logo tile:** 72×72, radius 20, `--ac` fill, glow `0 10px 30px var(--sh)`. The check-wave stroke **draws in** on mount.
  - **H1:** "Welcome to" on one line and "Task**Tracker**" on the next, with "Tracker" in `--ac`. Space Grotesk 40/700, tracking −0.03em, line-height 1.1.
  - **Intro:** "Your personal log of everything you finish at work. Let's get you set up; it takes less than a minute." (16px, `--mt`, line-height 1.5).
  - **Three feature rows** (36px rounded icon tile plus 14px text):
    - Plus icon (course colours): "Log a finished task in seconds"
    - Calendar icon (assignment colours): "See every week on a calendar"
    - Lock icon (accent colours): "Works offline; your data stays on this PC"
  - **Decoration:** three **floating example pills** (course and assignment styled, like the History pills) gently bob up and down (±8px, 6s, offset). Mark them `aria-hidden`.
  - **Footer:** "Powered by Brainwave BPO Inc." (12px, `--mt`).
- **Right area:** centred, 560px column, gap 28.
  - **Progress** (Steps 1–2 only): a label (12px uppercase, `--mt`, letter-spacing .08em) and two 5px bars.
    - Step 1: "STEP 1 OF 2 · YOUR NAME". The first bar is `--ac` and the second is `--bd`.
    - Step 2: "STEP 2 OF 2 · PROFILE PICTURE (OPTIONAL)". Both bars are `--ac`.

### 5.2 Step 1: Username (mandatory)
- **H2:** "First, what should we call you?" (Space Grotesk 30/600). **Sub:** "Your name appears in the header and on your exports." (15px, `--mt`).
- **Field:**
  - Label "Username" with a red `*` (`--er`). On the right, a counter `n/40` (muted).
  - Input: 52px tall, radius 12, 16px text, placeholder "e.g. Zyzy", `maxLength=40`, `aria-required="true"`, **autofocus**.
  - Focus style is the same as elsewhere (`--ac` border plus `--ring` halo).
- **Continue** button:
  - **Look:** 54px tall, radius 14, full width, with a right-arrow icon.
  - **Empty name:** muted style (`--bd` background, `--mt` text), but **still clickable**. Clicking it, or pressing Enter, while empty:
    - The field **shakes** (450ms) and gets an `--er` border.
    - An error appears below it: alert icon plus "Please enter a username to continue." (`role="alert"`).
    - Focus returns to the input.
  - **Valid name:** primary style (`--ac` background, `--acx` text).
  - Typing clears the error.
- Hint under the button: "Required · press Enter to continue".
- **Valid** means the trimmed length is 1–40. Store the trimmed value.

### 5.3 Step 2: Profile picture (skippable)
- **Header row:**
  - An **88px live preview avatar** with a ring (`0 0 0 4px --bg, 0 0 0 6px --ac`). It shows the current choice, or the initial if nothing is picked.
  - **H2:** "Nice to meet you, {username}!" (Space Grotesk 28/600).
  - **Sub:** "Pick a buddy or upload your own photo. This step is optional."
- **`AvatarPicker` grid:** 3 columns, gap 12, 6 tiles (each a `button` with `aria-pressed`).
  - **Tile style:** 132px tall, radius 16, `--sf2` fill, 1px `--bd` border. Each holds a 72px avatar and a 13/600 label.
  - Tiles 1–5 are the animals, in order: Cat, Shiba, Panda, Fox, Bunny.
  - Tile 6 is **Upload photo**: a dashed border, a 72px `--bd` circle with an upload-arrow icon, and the text "Upload photo" with "PNG or JPG" under it.
  - **Hover:** the tile lifts 3px, its border changes to `--mt`, and the face scales to 1.08 and rotates −4° (springy).
  - **Selected:** `--ac` border, a 3px `--ring` ring, a slightly lighter fill, and a 24px `--ac` **check badge** at the top right. The face stays scaled and rotated.
- **Upload photo flow:**
  1. `profile.pickImage()` opens the native file dialog.
  2. A **Crop dialog** opens: a circular mask, drag to position, a zoom slider plus mouse wheel, and **Cancel** / **Use photo**. Use `react-easy-crop` or similar and output a 256×256 PNG data URL.
  3. On **Use photo**, the Upload tile becomes selected and shows a thumbnail of the photo in place of the icon, and the preview updates. **Cancel** leaves the previous choice unchanged.
  - The note under the grid while Upload is selected reads: "Opens a file picker, then a round crop: drag to position, scroll to zoom."
- **Footer row:**
  - **Back** (secondary, left).
  - A spacer.
  - **Skip for now** (an underlined text button, `--mt`). It sets `avatar = null` and goes to Step 3.
  - **Finish setup** (primary). It's disabled-looking with `aria-disabled` until something is picked, then goes to Step 3 with the chosen avatar.
- Keyboard: arrow keys move between tiles and Enter/Space selects. Esc does nothing here, so the user can't skip by accident.

### 5.4 Step 3: All set
- Centred column, gap 22.
- **Big avatar:** 150px with a ring (`0 0 0 6px --bg, 0 0 0 8px --ac`) and a glow `0 18px 50px var(--sh)`. It **pops in** (scale .6→1, springy). Three small coloured **sparkle dots** (teal, amber, accent) pulse outwards on a loop.
- **H2:** "You're all set, {username}!" (Space Grotesk 32/600).
- **Sub:**
  - If a picture was picked: "Your profile is ready. Let's log your first task."
  - If skipped: "We'll use your initial for now. Add a picture anytime in Account."
- **Start tracking →**: primary, 320×54, radius 14. It calls `onboarding.complete({ username, avatar })`, then crossfades to **Today**, with the header and tabs animating in and the Task Name field focused.
- **Back to profile picture**: a small `--mt` text button.
- **Persisting:** save when **Start tracking** is pressed. If the app is closed on Step 3 before that, save anyway when the window closes, because the username is valid.

---

## 6. Motion

| Element | Motion |
|---|---|
| Logo tile | The check-wave stroke draws in (`stroke-dashoffset` 40→0, 1.1s, 200ms delay) |
| Step change | The new step slides in from x +28px and fades in (450ms, ease `[0.2,0.8,0.2,1]`). Going back slides from −28px. Use `AnimatePresence mode="wait"`. |
| Progress bars | The second bar's colour fills left to right (300ms) when entering Step 2 |
| Empty username | Shake x `[0,-6,6,-6,6,0]` over 450ms, then the error line fades in |
| Avatar tiles | Pop in staggered 60ms apart (scale .9→1, y 8→0). Hover/selected face: spring scale 1.08 and rotate −4°. The check badge scales in. |
| Preview avatar | Cross-fades and scales .9→1 when the choice changes |
| Step 3 avatar | Pops in (scale .6→1, spring). Sparkles loop (scale .4→1.6 while fading out, 1.6s, staggered 0.5s). |
| Floating pills | Bob ±8px over 6s, offset −2s/−4s |
| Finish → Today | The welcome screen fades out, the header slides down 12px, and the panels slide in as on normal app launch |

**Reduced motion:** no shake (show the error only), no drawing, bobbing, sparkles or pops. Steps switch instantly and every element appears in its final state.

---

## 7. Accessibility
- Each step's H2 gets focus (`tabIndex=-1`) when the step appears, except Step 1, where the input gets focus.
- The error uses `role="alert"`. The input has `aria-invalid` and `aria-describedby` pointing to the error.
- Avatar tiles are `button`s with `aria-pressed` and an accessible name (e.g. "Panda avatar"). The upload tile is named "Upload your own photo".
- Text contrast stays AA in every theme. The Welcome screen uses tokens only, with no hard-coded colours.

---

## 8. Files to add or change

```
src/renderer/features/onboarding/
  Welcome.tsx            # flow state machine: 'name' → 'avatar' → 'done'
  BrandPanel.tsx
  StepUsername.tsx
  StepAvatar.tsx
  StepDone.tsx
src/renderer/components/
  Avatar.tsx             # shared renderer (section 4)
  AvatarPicker.tsx       # 6-tile grid, reused in Account
  CropDialog.tsx
  avatars/               # Cat.tsx … Bunny.tsx (or svgr imports)
resources/avatars/*.svg  # artwork (provided)
src/main/ipc.ts          # onboarding.status / complete, profile.pickImage
src/main/db.ts           # migration (section 3.2)
src/renderer/app/App.tsx # gate: render <Welcome/> until onboarding complete
src/renderer/features/account/ProfileCard.tsx  # use AvatarPicker in "Change picture" popover
```

---

## 9. Acceptance criteria (Phase 11)

- ✅ On a **fresh install**, the app opens on the Welcome screen. The header and tabs are hidden and shortcuts are disabled.
- ✅ Step 1 **cannot** be passed with an empty or whitespace-only name. Continue and Enter shake the field and show the error. Names over 40 characters can't be typed.
- ✅ Step 2 shows **5 animals + Upload**. Picking one updates the live preview. **Skip for now** goes to Step 3 and leaves the avatar `null` (the initial is shown).
- ✅ Upload → crop → **Use photo** saves a 256px circular PNG, and **Cancel** keeps the previous choice.
- ✅ **Start tracking** saves the profile and opens Today with Task Name focused. A restart does **not** show the Welcome screen again.
- ✅ The header avatar pill and Account show the chosen animal, the photo or the initial correctly, in **all 5 theme variations**.
- ✅ Account → camera button → Change picture works with the same picker, including **Remove picture**.
- ✅ An **existing install** with a username and tasks upgrades without seeing onboarding, and an old photo avatar still shows.
- ✅ With reduced motion on, the whole flow works with no animation and nothing is hidden.
- ✅ Vitest covers username validation, the migration and the `Avatar` type guard. A Playwright smoke test covers fresh install → name → skip → Today → restart (no welcome).

---

## 10. Packaging note
Make sure `resources/avatars/*.svg` is bundled, either imported by the renderer (recommended) or listed in `extraResources`. Nothing in this feature needs the network.
