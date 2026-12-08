# PriBha World

**Created by Priyanshu Bhatia** · Live: https://priyanshumasai21.github.io/pribha-world/

A virtual travel explorer built only from **real places**: Google Street View, real 360° photographs and real 360° videos. There are no cartoon or 3D models.

## Tour 01 — South Korea

| # | Destination | AI local |
|---|---|---|
| 1 | Myeongdong Night Market (with a street-food menu decoder) | Mr. Kim, street-food vendor |
| 2 | Gyeongbokgung Palace & Bukchon Hanok Village | Mr. Park, Bukchon resident |
| 3 | Yeouido Han River & Banpo Rainbow Bridge | Minji |
| 4 | Hongdae & N Seoul Tower | Jun, Hongdae busker |
| 5 | Busan Haeundae & Gamcheon Culture Village | Minji |
| 6 | Jeju Seongsan Ilchulbong & Olle Trail | Grandma Oh, haenyeo diver |

## Features

**Experience South Korea in VR — for real.**

- **Live · Relax mode (continuous, real motion):** 24/7 live cameras (Han River at Banpo Bridge, Haeundae Beach), 4K walking films and 360° videos, so people, traffic, the river and the waves are always moving. Live cameras embed by channel, so restarted streams keep working. Calm mode hides everything except the place. Nothing is drawn over the YouTube player.
- **Practice mode:** after any Korean reply, tap *Say it*; speech recognition scores your pronunciation letter by letter (jamo) and answers 완벽해요 / 잘했어요 / 다시 해 봐요.
- **Travel passport:** a Korean seal is stamped for each place you visit (any mode).
- **Hanbok try-on** in the selfie cam (tap 한복 to cycle colours; it is included in photos), plus the big arm heart (머리 위 하트) gesture.
- **Comfort & privacy** (Me → Comfort & privacy): larger text and controls, reduced motion, and private mode. In the traveler list you can also mute or block anyone.

- **Modes:** Street walk (Google Street View — works with no key through Google's own embed; 5–7 tour stops per destination, W/S or autoplay hop between them), Guided tour (360° YouTube videos with a guide panel beside the player), and Aerial 360° (real drone/rooftop spheres from Wikimedia Commons).
- **Sources:** Street View, real CC photo spheres (credited), or your own 360° photos and videos (with the WebGL 4K/8K enhancer).
- **Controls:**
  - Ground arrows, W/S/↑/↓ to step, A/D to strafe, ←/→ and Q/E to look.
  - Drag to look; wheel, pinch or +/- to zoom up to 4×.
  - Touch joysticks, gyroscope (G), fullscreen (F).
  - Space toggles the autoplay walk with narration.
- **Mini-map:** OpenStreetMap with your position, field-of-view cone, landmarks, clickable photo nodes and other travelers (L to expand).
- **Time & weather:** live Seoul time (KST) and weather (Open-Meteo), with Morning, Golden hour, Rainy night (raindrop lens) and Cherry blossom (falling petals) filters for photo spheres (M).
- **Spatial audio:** binaural real field recordings from Freesound, panned with HRTF as you turn.
- **AI locals (T):** type or speak in any language; they reply in spoken Korean with Hangul, romanization, translation and meaning. Uses Gemini when a key is added, with an offline fallback.
- **Avatar & gestures:** an avatar creator covering all skin tones, hairstyles and outfits including hanbok; a selfie/mirror cam; Korean gestures (finger heart, cheek heart, bow, V-sign, wave).
- **Live travelers (C):** presence pins and cards, place and global text chat with translation, and push-to-talk spatial voice (hold X). It runs peer-to-peer over public Nostr relays, so treat it as a public space.
- **Photo mode (H):** hides the UI; P/Enter takes a shot with a shutter sound, the current filter, your selfie and a PriBha World stamp.
- **VR / AR:** V enters WebXR VR on Quest / Vision Pro (controller trigger walks). On phones without WebXR it switches to a Cardboard-style headset mode: split-screen stereo, head tracking, and look down at your feet for 1.5 s to walk. Guided 360° videos also open in the YouTube app for its headset mode. R opens an AR portal.

## Keys (all optional, free)

| Key | Unlocks |
|---|---|
| Google Maps / YouTube key (`VITE_GOOGLE_MAPS_API_KEY`) | Optional: PriBha's own WASD/joystick control of Street View, live mini-map tracking, YouTube 360° search |
| Gemini API key | Free-form conversation with AI locals, chat translation |
| Freesound API key (`VITE_FREESOUND_API_KEY`) | Binaural soundscapes |

Enter keys on the landing screen (stored in your browser only) or add them as GitHub repository secrets.

## Sources and rules

- Google Street View is shown unaltered, through Google's keyless embed or the official Maps JavaScript API, with Google's logo and terms kept visible. Filters and photo capture apply only to photo spheres; a Street View shot becomes a postcard instead.
- 360° videos play in YouTube's official embed with nothing drawn over the player.
- Real photo spheres come from Wikimedia Commons (geo + full-text `nearcoord:` searches, Mapillary 360° imports and Pano360-tagged files) under their licenses and are credited on screen.
- Other virtual-tour sites are linked to, never copied.

## Structure

```
src/
  tours/registry.ts          all tours + "More real tours coming soon"
  tours/south-korea/         the six destinations, Street View spots, landmarks, videos, foods
  tours/template/            copy this to add a new country
  real/                      Explorer, StreetPano, SpherePano (VR/AR), MiniMap, social, effects
  realtour/                  guided 360° video tour, AI locals, avatar figure
  engine/                    4K enhancer, filters, weather, spatial audio
  ui/                        Landing, AvatarCreator, Studio, viewers
```

## Develop

```
npm install
npm run dev
npm run build        # dist/ (GitHub Pages)
```
