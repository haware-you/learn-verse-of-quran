# Theme backdrop art

Hand-painted 2D scenes, one per theme, sitting far behind the UI at low opacity.

The look is taken from Higgsfield Studio's **KÖK BÖRÜ** short film
(<https://higgsfield.ai/@higgsfield.studio/projects/kok-boru-film>), whose pipeline is
AI generation *hand-edited and painted over* — their own note is that they kept
"brushstrokes loose to maintain painterly textures". That is the target: painted, not
rendered; loose, not clean.

## The five traits that define the style

Observed across the film's environment stills:

1. **Loose visible brushwork.** Soft edges throughout, no linework or outlines. Forms
   resolve at a distance and fall apart up close.
2. **Desaturated cold-neutral base.** Slate blue, ice grey, fog white, teal-black. The
   whole film lives in a narrow band of cool greys.
3. **Heavy atmospheric perspective.** Distant forms dissolve into fog and lose contrast
   almost completely. This is the single most useful trait for our purposes — see below.
4. **Large negative space.** Cinematic wide framing where most of the frame is empty
   snowfield or empty sky.
5. **Exactly one warm accent** against the cold field — firelight, rust, ochre. Never two.

## How we adapt it (read before generating anything)

**Traits 3 and 4 are why this style works as a background at all.** Fog and negative
space are built-in quiet zones. Generate scenes where the empty region falls in the
CENTRE of the frame, because that is where the mushaf hero and the translation sit.
A composition with its subject dead centre is unusable here no matter how good it looks.

**Trait 5 is what we change, and it is the whole trick.** The film has one fixed warm
accent. We keep the cold desaturated base identical across all twelve scenes and let
*the theme's own colour* be the single accent instead. That does three things at once:

- All twelve backdrops read as one film rather than twelve stock images.
- Theme colour keeps doing the identifying work, which is the existing rule in
  `globals.css` — colour is an accent, never a saturated ground.
- The accent is applied in CSS as a wash over the art, so you can recolour a theme
  without regenerating its artwork.

So: **paint the scenes cold and neutral. Do not paint the theme colour in.** The app
adds it.

**Keep every scene unpeopled.** No human or animal figures, and above all no depiction
of prophets. This is why `qasas` below is an empty caravan route rather than a scene from
any story. The film's own subject matter (wolves, riders, a shaman) is exactly what we
take none of.

## Format

- **WebP**, ~2000px wide, quality ~80. These sit at 7–10% opacity behind a mask, so
  detail is wasted bytes.
- Name the file after the theme id: `ahkam.webp`, `kawniyyah.webp`, …
- Drop it in this folder, then add the line to `THEME_ART` in `src/lib/theme-art.ts`.
  A theme missing from that map renders no backdrop, so partial coverage is fine.

## Base prompt

Prepend this to every scene prompt:

> Hand-painted 2D matte painting, loose visible brushstrokes, painterly texture, soft
> edges, no linework. Heavily desaturated cold neutral palette — slate blue, ice grey,
> fog white, teal-black. Strong atmospheric perspective, distant forms dissolving into
> fog. Cinematic wide shot, vast negative space in the centre of the frame. No people,
> no animals, no figures, no text. Muted, quiet, low contrast.

## The twelve scenes

| id | Scene |
|---|---|
| `ahkam` | A madrasa arcade in flat morning light. Repeating arches receding into fog, straight shadows across an empty stone courtyard. Order, measure, boundary. |
| `kawniyyah` | A vast night sky over low mountain silhouettes. Stars scattered thin, the range barely readable through haze. Emptiness at centre. |
| `qasas` | An empty caravan route across dunes at first light. Distant city walls dissolving in dust on the horizon. No caravan — only the road. |
| `aqidah` | An unbroken horizon before dawn, one point of light low in an enormous sky. Almost entirely empty frame. |
| `akhlaq` | A walled garden terrace in soft overcast light, blossom reduced to loose grey-pink dabs, paths receding into mist. |
| `muamalah` | A harbour at slack tide seen wide, moored hulls as soft shapes in fog, empty quay stones in the foreground. |
| `akhirah` | Still water meeting a dusk sky at a long low horizon, the join between them almost invisible. The darkest of the twelve. |
| `dua` | The interior of a mihrab niche in near-darkness, a single lantern glow high up, the arch dissolving into shadow. |
| `sabr` | One mountain face in heavy rain and mist, most of it lost to weather. Almost monochrome. The quietest of the twelve. |
| `dakwah` | Dawn breaking over low hills, an empty road leading out of frame toward the light. |
| `family` | A courtyard at dusk, one lit window, an olive tree as a loose dark mass. Enclosed and still. |
| `tazkiyah` | A clear spring over pale stones, water surface catching flat sky, new growth at the margins as soft green-grey. |

## Sanity check before you commit a file

Set it as the backdrop, open the study page, and read a full passage of Arabic. If at any
point you noticed the picture, it is too loud — reduce `--theme-art-opacity` in
`globals.css` rather than editing the art. If you never noticed it, it is working.
