# PriBha World

Created by **Priyanshu Bhatia**.

**Live site:** https://priyanshumasai21.github.io/pribha-world/ (deployed automatically by GitHub Actions on every push to `main`).

A walkable 3D atlas of real places. Phase 1 has the foundation: the modular tour architecture, the glass landing screen, Google Maps Photorealistic 3D Tiles with a stylized fallback world, walk and drone controls, the teleport bar and four lighting moods.

## Run it

```bash
npm install
cp .env.example .env        # paste your key into VITE_GOOGLE_MAPS_API_KEY
npm run dev                 # http://localhost:5173
```

- `npm run build` creates a production build in `dist/`.
- `npm run build:preview` creates a single self-contained `dist-preview/index.html` for quick sharing.

Without a key, or when `tile.googleapis.com` can't be reached, the app switches to its stylized procedural world on its own and shows a short notice. You can also paste a key on the landing screen. It is saved in that browser's localStorage, and a key in `.env` always takes priority.

### Google key checklist
1. Google Cloud Console → new project `PriBha-World`.
2. APIs & Services → Library → enable **Map Tiles API**.
3. Credentials → Create API key → restrict it to the Map Tiles API and add HTTP referrers for `http://localhost:5173/*` and your deployed domain.
4. Put it in `.env` as `VITE_GOOGLE_MAPS_API_KEY`.

Google's attribution overlay is rendered automatically (bottom right) as the Map Tiles policy requires.

## Controls

| Action | Desktop | Touch |
|---|---|---|
| Move | W A S D / arrows, Shift to sprint | On-screen pad |
| Look | Click to lock the mouse (Esc to release) or drag | Drag the screen |
| Walk ⇄ Drone | F or the Walk/Drone toggle | Toggle |
| Drone up / down | Space or E / Q or C | ▲ ▼ buttons |
| Teleport | 1–5 or the bottom bar | Bottom bar |

In walk mode the camera follows the ground by raycasting against either the Google tiles or the fallback scene, using a BVH to keep it fast.

## Project layout

```
src/
  tours/
    types.ts               Tour + Destination types
    registry.ts            Live tours + "Coming soon" slots
    south-korea/
      index.ts             5 destinations: coordinates, camera shots, fallback scenes
      scenes.tsx           Procedural Namsan, Gyeongbokgung, Yeouido, Haeundae, Seongsan
    template/index.ts      Copy this to add a new country
  engine/
    WorldCanvas.tsx        R3F canvas: Google tiles or fallback + atmosphere + controls
    GoogleTiles.tsx        3d-tiles-renderer + Google auth, Draco, fade, reorientation
    PlayerControls.tsx     Walk / drone / landing orbit, ground following
    Atmosphere.tsx         Sky, fog, sun, IBL, rain
    lighting.ts            Golden Hour, Clear Day, Rainy Mood, Neon Night presets
    kit.tsx                Reusable procedural parts: terrain, water, city blocks, trees, hanok roofs
    input.ts               Shared input/ground refs
  state/store.ts           Zustand store (screen, destination, mode, lighting, tiles status)
  ui/                      Landing, HUD, logo
```

**Coordinate frame:** each destination's origin is the landmark at ground level, with +Y up, +Z north and +X west. This is the frame `ReorientationPlugin` gives the Google tiles, so the same camera shots work in both modes.

## Real 360° walking tours with a guide (new)

**Real 360° walking tour with a guide** (landing screen) plays real 360° walking-tour footage through **YouTube's official embedded player** while an animated guide walks beside the video:

- **Built-in tours:** LEO SCOTIA's 4K Seoul walking tour, Seoul Metropolitan Government's *SEOUL 360: Seoullo 7017*, and Busan City's (*Dynamic Busan*) 360° videos. **Add any YouTube 360° video** by pasting its link, or **search YouTube** (needs your Google key with *YouTube Data API v3* enabled).
- **Controls:** Space/K walk/stop · A/D or ←/→ look left/right · Q/E or ↓/↑ look down/up · +/− zoom · 0 reset · J/L ±10 s · R walking speed · G gyroscope · F fullscreen · T talk · N next tour · drag the video. On-screen look pad and zoom for touch. **VR** opens the video in the YouTube app (Cardboard / headsets).
- **Your guide** (Minji the student, Mr. Park the historian, or Auntie Kim the street-food vendor) walks while the video plays, narrates each place as the tour progresses, and speaks Korean phrases out loud (Web Speech, ko-KR).
- **Talk to the guide** by text or voice (mic, in English, Hindi, Spanish, French, Japanese or Korean). Replies come as a **meaning card**: Korean (Hangul) + romanization + 🔊 pronunciation + translation + cultural nuance (jondaetmal vs banmal, etiquette). Works **offline** with a built-in phrase engine; add a **Gemini API key** in Guide settings (or `VITE_GEMINI_API_KEY`) for free conversation.

Nothing is drawn over the YouTube player — the guide and controls sit beside it, as YouTube's API policies require. Videos stay on YouTube and their creators keep all rights.

## Real 360° places

**Explore real places in 360°** on the landing screen, or **Real 360°** in the 3D HUD, opens a full-screen explorer that shows **real photography** instead of 3D models:

| Tab | Imagery | Needs |
|---|---|---|
| **Street View** | Live Google Street View at curated spots. **Walk tour** autoplays Seoul day-to-night along real streets, with captions | Maps key with **Maps JavaScript API** enabled |
| **Real photos** | Freely licensed 360° photo spheres from **Wikimedia Commons**, found by location near each place and credited (photographer, licence, link) | Nothing — no key |
| **My 360** | Your own photo spheres (4K-enhanced) | — |

**Controls:** W/↑ walk forward · S/↓ back · A/← D/→ turn · Q/E look down/up · +/− or scroll zoom · drag & pinch · 1–5 places · Space walk tour / slideshow · G gyroscope · M mood (photo spheres only; Google imagery is never altered) · V VR (WebXR, photo spheres) · F fullscreen · H help · Esc leave. Phones get dual virtual joysticks (move/turn + look) and gyroscope look.

Other 360° tour sites the explorer links out to (their photos stay on their sites; we don't copy them): [Korea 360 View](https://topo360vr.com/en/) and [TrueVirtualTours — Seoul](https://truevirtualtours.com/tour/seul).

Code: `src/real/` (`RealExplorer.tsx`, `StreetPano.tsx`, `SpherePano.tsx`, `commons.ts`, `Joysticks.tsx`, `realTour.ts`).

## 3D Walking Tour

**Play 360° walking tour** on the landing screen, or **Tour** in the HUD, starts "Seoul — Day to Night", a guided tour of about six minutes that plays like a 360° video. The camera moves through Gyeongbokgung, Gwanghwamun Square, Deoksugung and its stone wall road at golden hour, Myeongdong's neon street and a night flight around N Seoul Tower. You can drag to look in any direction while it moves.

- **Player:** play/pause (Space), chapter scrubber, ±10 s (←/→), 0.5–2× speed, captions (C), a compass that resets your view, and **Free roam**, which drops you into walk mode wherever you are.
- **Editing the tour:** routes, camera focus points, lighting and captions live in `src/tours/south-korea/walkingTour.ts`. `src/engine/TourDirector.tsx` moves the camera.
- **Caption sources:** Korea Heritage Service, Visit Korea, the Seoul Metropolitan Government (Gwanghwamun Square), Wikipedia.
- **Google tiles:** with a Maps key, the same routes play over the Google 3D tiles, because the coordinates use the same local frame.

## 360° Places

Open **360°** in the HUD.

- **My photos:** add a 360° photo you took yourself, such as a phone photo sphere, a 360-camera shot or a wide panorama. The enhancer (`src/engine/enhance.ts`) runs on your graphics card. It fits the photo onto a 2:1 equirectangular canvas, upscales it to **4K (4096×2048)** or **8K** with a Lanczos-3 filter, sharpens edges, adds local contrast and vibrance, and applies one of six looks. A before/after slider shows the result. Photos are saved in IndexedDB in your browser.
- **Portals:** every photo you attach to a destination appears there as a glowing orb with a beam of light. Click it, or walk into it, to step inside the photo.
- **Snap 360:** captures the 3D world around the camera as a 4K photo sphere, which then goes through the same enhancer.
- **360° video:** choose an equirectangular MP4, such as an Insta360, GoPro MAX or Ricoh Theta export. It plays on a sphere with live GPU sharpening, vibrance and the six looks. Videos play for the current session only and aren't stored.
- **Street View:** opens live Google Street View at preset viewpoints through Google's official viewer. Your key needs the **Maps JavaScript API** enabled as well as the Map Tiles API.

The enhancer uses standard sharpening and resampling, not AI, so it sharpens existing detail without inventing new detail. For true AI upscaling, run your photo through an AI upscaler first and then add it here.

Google's terms don't allow downloading, saving, modifying or re-hosting Street View imagery, including screenshots. That's why Street View only streams live, and the enhancer is only for photos you own.

## Adding a country
1. Copy `src/tours/template` to `src/tours/<country>`.
2. Fill in the destinations (`lat`, `lon`, `ellipsoidHeight`, `aerial` and `street` shots) and build a fallback scene from `engine/kit.tsx`.
3. Register it in `src/tours/registry.ts` (and remove its "Coming soon" slot).

## What later phases plug into
- **Phase 2 (living world):** add moving elements as children in each fallback scene, or in a per-destination overlay group rendered on top of the Google tiles. The `useGlow()` hook already tracks day and night for headlights.
- **Phase 3 (avatars):** `PlayerControls` owns the camera rig. Third-person view can offset from the same yaw, pitch and position.
- **Phase 4 (WebXR and joysticks):** the simple touch pad writes to `virtualKeys` and `virtualLook` in `engine/input.ts`. Joysticks and XR thumbsticks can feed the same inputs.
