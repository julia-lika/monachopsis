# Assets

## Yasu's Backrooms Material Pack

The wall, floor and ceiling textures are from Yasu's pack and are licensed
under CC BY 4.0. The original license and README are kept in `textures/yasu/`.

The Level 0 set used by the game lives in `textures/level0/`. These files were
resized from the 4K originals so they load fast and fit in the Quest's memory:

| File | Source | Size |
| --- | --- | --- |
| `wallpaper-color.jpg` | `Backrooms_Wallpaper_01_Color` | 1024 |
| `carpet-color.jpg` | `Backrooms_Carpet_01_Color` | 1024 |
| `carpet-normal.jpg` | `Backrooms_Carpet_01_Normal` | 512 |
| `ceiling-tile-color.jpg` | `Backrooms_Ceiling_01_Color` | 512 |
| `light-panel.jpg` | `Backrooms_Ceiling_04_Color` + `Backrooms_Ceiling_04_Emissive` | 512 |

Attribution: Yasu / @mvyasu
Source: https://mvyasu.itch.io/backrooms-material-pack

## Project KV31 (The Backrooms): lobby metal room

The lobby (floor 0, solo and duo) reproduces the metal room of "Project KV31
(The Backrooms)" by LC_3D, licensed CC BY 4.0, with the model's own materials
and no textures, like the original:

- walls, floor, ceiling and the ceiling grid use its matte grey
  (`color_12568524`, `#adabab`); the grid is one InstancedMesh built in
  `js/components/lobby/lobby-builder.js`;
- `models/lobby-lockers.glb` is the model's light-grey locker wall
  (`color_14541540`) with its black handles (`color_2829873`), cut out of the
  3 MB model by `tools/build-lobby-lockers.mjs`, simplified and quantized to
  ~17k vertices / 380 KB, and placed on the wall behind the spawn;
- the metal props (terminal table, exit door casing, TV cabinets, pipes and the
  operator's posts) use the lockers' light grey (`js/components/lobby/lobby-metal.js`).

Attribution: LC_3D
Source: https://sketchfab.com/3d-models/project-kv31-the-backrooms-8a0e067e92f941a0905863f12f0f7ee1

## Game Ready Backrooms Asset Pack Vol. 2

`models/backrooms-vol2.glb` comes from Oxygen's pack. The itch.io page lists
the pack as CC0 1.0 Universal.
Its embedded texture atlas was re-encoded from a 2048 PNG to a 1024 JPEG to
cut the file from 5.8 MB to 1.3 MB.

Source: https://oxygen3d.itch.io/game-ready-backrooms-asset-pack-vol-2

## Ottoman Empire Signs

The sign texture is used as a temporary wall prop. The original Blender source
is preserved in `assets-source/ottoman/` because the downloaded package does
not include a machine-readable license file. Confirm the creator's usage terms
before publishing or distributing the project.

Source: https://bluebarrytv.itch.io/ottoman-empire-signs

## PSX Liminal Kit Free

`models/door-yellow.glb` comes from the PSX Liminal Kit Free asset pack and
is licensed under CC BY 4.0. The original license is preserved in
`psx-liminal-kit/LICENSE.txt`.

Attribution: heyheythere
Source: https://heyheythere.itch.io/psx-liminal-kit

`models/psx-exit-sign.glb`, `models/psx-vent.glb` and
`models/psx-door-nowhere.glb` come from the same kit (PSX Liminal Kit Free, CC
BY 4.0). The kit's GLBs point to an external `atlas.png`; the atlas is embedded
in each of these files (and in `door-yellow.glb`) because the external texture
rendered black in the browser. `textures/psx/damp-stain.png` and
`textures/psx/wall-stain.png` are decals derived from the kit's damp carpet and
stained wallpaper textures.

## Almond Water

`models/almond-water.glb` is "Almond Water [Backrooms]" by CrZ, licensed CC BY
4.0. Its 2048 label texture was converted to a 1024 JPEG to cut the file from
584 KB to 186 KB.

Attribution: CrZ (https://sketchfab.com/CrZZ)
Source: https://sketchfab.com/3d-models/almond-water-backrooms-c63de5037da941da9c8a636c7a25a73b

## The Backrooms - Skin Stealer w/ animations

`models/skin-stealer.glb` is "The Backrooms - Skin Stealer w/ animations" by
jake25916, licensed under CC BY 4.0 (Creative Commons Attribution). It
replaced the earlier Bacteria model. The FBX from Sketchfab was converted to
glTF with its zombie run animation, then made low-poly to match the rest of
the Backrooms: the mesh was simplified from 36.9k to 4.4k triangles, the
normal and specular maps were dropped and the skin texture was reduced from
4096 to 128 px with nearest filtering (pixelated), from 100 MB to 0.3 MB. `img/pc/skin-stealer.png` is a render of
the same model.

The base mesh and the run animation come from Mixamo (character "Ch30",
take "mixamo.com"), which Adobe lets you use in games and videos without
attribution, as long as the raw files are not redistributed on their own.

Attribution: jake25916 (https://sketchfab.com/jake25916)
Source: https://sketchfab.com/3d-models/the-backrooms-skin-stealer-w-animations-68d78f780d67410ead0b62fe6d069b33
License: https://creativecommons.org/licenses/by/4.0/

## Furniture Pack

`models/furniture-pack.glb` is the "Furniture Pack" by the soppy prisma
models, licensed CC BY 4.0. It furnishes the phase 0 lobby (sofa, armchair,
desk, chairs, metal table and CRT terminal).

Source: https://sketchfab.com/3d-models/furniture-pack-497aaaef39ff470f8438aadf6369c149

## Dead Hazmat Female

`models/dead-hazmat-agent.glb` is "Dead Hazmat Female" by OHR3D, licensed
CC BY 4.0. It is the missing agent found on floor 5 of the solo campaign. The
glass and wall placeholders were removed, the specular-glossiness material
(not supported by the three.js in A-Frame 1.8) was converted to
metallic-roughness, and the textures were resized to 1024 (normal map 512),
cutting the file from 4.9 MB to 1.9 MB.

Attribution: OHR3D (https://sketchfab.com/ohrtg)
Source: https://sketchfab.com/3d-models/dead-hazmat-female-2e879c914d6b4e15a05f8496977854fd

## Backrooms Level 37 Poolrooms

The Poolrooms map (second solo map) uses Cenji's free "Backrooms Level 37
Poolrooms" pack. Only the pieces the game uses were imported, not the whole
pack (the license does not allow redistributing it as an asset pack):

| File | Source |
| --- | --- |
| `textures/poolrooms/tile-color.png` | `Cenji_Tile_BaseColor`, extracted from the GLBs |
| `textures/poolrooms/tile-normal.png` | `Cenji_Tile_Normal`, extracted from the GLBs |
| `models/poolrooms/PRP_02_FloorDrain.glb` | unchanged |
| `models/poolrooms/PRP_03_WallVent.glb` | unchanged |
| `models/poolrooms/PRP_06_WallLight.glb` | unchanged |
| `models/poolrooms/PRP_08_TiledBench.glb` | unchanged |

The bottomless water is drawn by the game (`quantum-map.js`), not taken from the pack.
The original license is kept in `models/poolrooms/LICENSE.txt`: personal and
commercial use allowed, attribution appreciated.

Created by Cenji.

## Water monster (Poolrooms)

`models/water-monster.glb` is the monster model provided by the project owner
(monstro_olhos_brilhantes_1.glb: a textured bust with its own emissive map for
the glowing eyes, originally 70 MB with 2.7M triangles and two 4096 PNG
textures). It was reduced for the Quest with meshoptimizer's attribute-aware
simplifier (`simplifyWithAttributes` with the `Permissive` flag, so it can
collapse across the many UV seams without breaking the shape): 60k triangles,
smooth normals baked from welded positions, a 2048 JPEG color texture and the
original eye glow as a 2048 PNG. Positions are quantized with gltf-transform
(1.8 MB).

## Operator corridor door and buttons (duo)

The door and window frames of the operator room are not a model file: they
are built in code (`js/coop/operator-frame.js`), an original design made for
this project.

`models/retro-button.glb` is "Retro Style Button" by MatthewGrantJohnson,
licensed CC BY 4.0.
Attribution: MatthewGrantJohnson (https://sketchfab.com/MatthewGrantJohnson)
Source: https://sketchfab.com/3d-models/retro-style-button-b30938a876a34b39917f83bb83a2db42

`models/partygoer.glb` is "Partygoer from Backrooms (Updated)" by FilinMinv,
licensed CC BY 4.0. Textures were resized to 1024 px with gltf-transform
(10.7 MB → 3.5 MB).
Attribution: FilinMinv (https://sketchfab.com/FilinMinv)
Source: https://sketchfab.com/3d-models/partygoer-from-backrooms-updated-472b932845a447a788712a81305526c6

`models/partygoer-espreita.glb` is the partygoer with the red balloon and
animations (Source engine `partygoer.mdl`, exported with Blender), provided by
the project owner as `partygoer.zip`; the original author and license were not
included in the zip. Textures were resized to 1024 px and converted to WebP
with gltf-transform (15.8 MB → 2.0 MB). Every so often it
appears crouched at the corner at the end of the operator's corridor, two
thirds of it peeking out with the balloon, for a few seconds (operator-corridor.js).

## Duo sounds

Provided by the project owner (original file names kept as reference):

- `audio/operator-ambience.mp3`: "backrooms ambience 2" (godbi_3, 522106). The
  operator's looping ambience in their lobby.
- `audio/explorer-ambience.mp3`: "whose is this creepy ambient sound"
  (u_sw4m729ttd, 232423). The explorer's looping ambience in the backrooms.
- `audio/partygoer-approach.mp3`: "creature screams in the distance"
  (distancingmyselffromthis, 223558). Plays while the partygoer walks down the
  operator's corridor.
- `audio/skin-stealer-chase.mp3`: "skinstealer chase | escape the backrooms"
  from the Voicemod sound library, provided by the project owner. Loops louder
  as the Skin Stealer gets closer (single player and duo explorer); converted
  to mono, +5 dB with a limiter. The sound comes from the game Escape the
  Backrooms (Fancy Games). **Rights: not cleared.** It is a sound from a
  commercial game, re-uploaded to Voicemod by a user, with no license that
  covers redistribution or public demos; credited in the game's ending
  credits. Replace it before any public build or publication (CHI) unless
  Fancy Games gives permission.
- `audio/walls-closing.mp3`: "high tension retro monster sfx" (kuzu420, 627754).
  Plays for the explorer when the AI starts closing walls around them.
- `audio/sanity-jumpscare.mp3`: "backrooms smiler jumpscare" (unr3al_backr00ms,
  123798). Plays when sanity runs out, in single player and for the duo explorer.
- `audio/solo-ending.mp3`: "looking for leviathans" (arcaneaxolotl, 391207).
  Plays during the single-player ending.
- `audio/operator-ambience.mp3` also loops in the single-player lobby and on floors 1 to 5.
- `audio/poolrooms-ambience.mp3`: "indoor swimming pool ambience" (alex_jauk,
  221717), re-encoded to 128 kbps mono. Loops as the ambient sound on every
  Poolrooms floor; those floors don't play the Backrooms ambience.
- `audio/poolrooms-swimming.mp3`: "swimming sounds" (dragon-studio, 331502),
  re-encoded to 128 kbps. Loops while the player swims in the deep water of the
  Poolrooms (fades in and out).
- `audio/umibozu.mp3`: "Umibōzu sounds" by Mazellmi, taken from a YouTube video
  (https://www.youtube.com/watch?v=wajz2d1MuSo) by the project owner (Lika).
  Re-encoded to 96 kbps mono and loudness-normalised (-16 LUFS). Loops as 3D
  (HRTF) sound coming from the umibozu in the Poolrooms: a faint, muffled growl
  from ~30 m that grows steeply as he gets closer, up to 2.4x volume when he
  touches the player (with a limiter), quieter while he dives. The YouTube video
  has no stated license: check the creator's usage terms, or swap in a
  CC0 sound, before publishing or distributing the project.
- `audio/solo-floors-6-10.mp3`: "voltage element" (moodmode, 217820). Loops on
  floors 6 to 10 of the single-player campaign.
- `audio/door-opening.mp3`: "door opening" (dragon-studio, 454242). Plays when
  the yellow door to the next floor opens (single player and duo explorer).
- `audio/door-bang-echo.mp3`: "door bang echo" (tanweraman, 505135). Plays a
  few times while the partygoer pounds on the operator's closed iron door.
  `audio/door-bang.mp3` is its first hit alone, played when the door shuts.
- `audio/radio-static-in.mp3` and `audio/radio-static-out.mp3`: two short cuts
  (0.5 s and 0.6 s, faded and loudness-normalised) of "radio static"
  (freesound_community, 6382). They play at the start and end of each sentence
  in the duo voice chat, for the explorer and the operator.
- `audio/waldosia-grito.mp3`: original female scream recorded by the project
  owner (Lika), trimmed to 1.0 s and distorted in a jumpscare style (pitch-shifted
  layers, ring modulation, hard clipping, bitcrush and band-passed electronic
  static), loudness-normalised. Plays when Waldosia jumps at the explorer in the
  duo limbo.
- `audio/opia-grito.mp3`: original male scream recorded by the project owner
  (Lika), trimmed to 1.4 s with the same distortion. Plays when Opia jumps at the
  operator in the duo limbo.
- `audio/almond-gulp.mp3`: one gulp cut from "gulping water" (freesound_community,
  83421). Plays when the player drinks Almond Water.
- `audio/almond-pickup.mp3`: "glass clink 7" (floraphonic, 188132). Plays when the
  player picks up an Almond Water bottle (desktop and VR).
- `audio/gear-pickup.mp3`: one pickup cut from "pickup plastic object"
  (freesound_community, 91036). Plays when picking up the QPS, Q-LINK or Zeta Visor.
- `audio/menu-beep.mp3`: "menu_beep_short_snap" (liecio, 533778, Pixabay). Plays
  on every button of the start menu (HTML and VR).
- `audio/training-documentary.mp3`: "degraded old sound documentary style"
  (liecio, 109764, Pixabay), mono 64 kbps. Background of the training tapes: it
  is mixed into both tutorial videos and loops quietly while a tape waits for
  the player's command.
- `audio/tutorial-step.mp3`: "atari style vibration 4" (freesound_community,
  103603, Pixabay). The next tutorial step: it is in the tapes at the start of
  each step and plays when a new duo tutorial hint shows for the first time.
- `audio/tutorial-done.mp3`: "collect points" (liecio, 190037, Pixabay). Plays
  when the player completes a tutorial step (the tape's ✓ and each piece of the
  operator's room examined).
- `audio/computer-click.mp3`: "computer mouse click" (universfield, 352734).
  Plays when the lobby computer is clicked, opened with E or touched in VR.

`models/smiler-repellent.glb` is the SMILER REPELLENT spray can, built for this
project from Lika's three.js reference (procedural label with the Smiler face, red
cap, metal shoulder and nozzle) and exported with GLTFExporter (label at 1024 px,
~0.18 MB). In duo it is the REPELENTE DE SORRISOS found in the last phase and used
in the finale. The node `cap` is hidden after the first spray.

`models/limbo-angel.glb` (winged eye, nodes `asas` and `olho`) and
`models/limbo-flower.glb` (flower with an eye) are Lika's own models. They are
the ANGEL and the FLOWER of the duo limbo (`js/coop/angel-limbo.js`): when the
explorer's sanity runs out, they guide the angel through the maze window to the
flower. The dreamcore room and the maze are built in code, inspired by "Maze" by
theannoyingdoggo on Sketchfab (CC BY 4.0).

`models/limbo-wall.glb` is "wall-dreamcore" by CatLoveCheese on Sketchfab (CC BY
4.0), sent by Lika. Reduced with gltf-transform for Quest: grass cards, 3D texts,
sky sphere, camera and light removed, the ground simplified (~53k → 3.6k tris)
and textures resized to 512 px (47 MB → 1 MB). It is the second-chance exit of the
limbo: past the window, a dark field rises to a slit of sky in a black wall.

`audio/limbo-dreamcore.mp3` was sent by Lika for the limbo ambience (loop).

`models/hazmat-agent.glb` is "Backrooms Rigged Hazmat" by Loco, licensed CC BY 4.0.
Textures were resized to 512 px with gltf-transform (3.2 MB → 2.4 MB). In duo it is
the skin of both agents: when the explorer reaches the operator's room, each player
sees the other as this hazmat agent (walk animation while moving, arms down when still).
Attribution: Loco (https://sketchfab.com/Loco420)
Source: https://sketchfab.com/3d-models/backrooms-rigged-hazmat-64d0069ed0cc420d8b3158ab8a3e6405

## Otimização para o Quest (04/12)

Os modelos foram passados pelo glTF-Transform (dedup, prune, weld) sem mudar
os nomes dos nós que o código procura. Texturas acima de 1024 px foram
reduzidas e PNGs sem transparência viraram JPEG:

| Arquivo | Antes | Depois | O que mudou |
| --- | --- | --- | --- |
| `partygoer.glb` | 3,5 MB | 1,0 MB | mapa ORM em JPEG |
| `retro-button.glb` | 3,0 MB | 0,2 MB | texturas 2048 → 1024 em JPEG |
| `water-monster.glb` | 1,9 MB | 1,4 MB | textura 4096 → 1024 (era ~85 MB na GPU) |
| `relogio-qlink.glb` | 3,6 MB | 2,4 MB | 96 peças viraram 9 (menos draw calls) |
| `chip-qps.glb` | 1,7 MB | 1,0 MB | 156 peças viraram 7, malha simplificada |
| `hazmat-agent.glb` / `dead-hazmat-agent.glb` | 2,4 / 1,9 MB | 1,9 / 1,3 MB | mapas PNG em JPEG |

Personagens escaneados (monstro d'água, agentes, Skin Stealer) não foram
simplificados: a simplificação abria costuras de UV visíveis.

O carregamento em tempo de execução fica em `js/vr-performance.js` (cache de
modelos, pré-aquecimento de shaders e texturas e orçamento de luzes).

## Fontes do menu (`assets/fonts/`)

- `vt323.woff2` — VT323, de Peter Hull (Google Fonts), licença SIL Open Font License 1.1.
- `special-elite.woff2` — Special Elite, da Astigmatic (Google Fonts), licença Apache 2.0.

- `textures/limbo/olho-gif.webp`: animação "eyes" de doombringer64 (DeviantArt, https://www.deviantart.com/doombringer64), com um olho só recortado de cada quadro do GIF numa folha de 60 quadros (6x10), para os olhos que se mexem nas paredes do quarto do limbo.

`models/limbo-escorregador.glb` is "Slide PlayGround" by vaedskalw
(https://sketchfab.com/3d-models/slide-playground-e59c8559ba42463881732790dcbfbb3c),
licensed CC BY 4.0. It was simplified (about 78k to 20k triangles) and its
textures were resized to 512 px WebP for the Quest.

The Poolrooms water colour and gloss (js/components/quantum-map.js) follow the
material of "VR-Animation water cube" by hantaro1917
(https://sketchfab.com/3d-models/vr-animation-water-cube-40b1b0aeea1e480a8857dea953e3b9dd),
licensed CC BY 4.0. The model file itself is not shipped.

## Training tapes

`video/tutorial-operador.mp4` and `video/tutorial-explorador.mp4` are the duo
training tapes, and `video/tutorial-solo.mp4` is the single player one (analog horror), generated with Python/PIL/ffmpeg. The icons come
from the project's own asset sheet, and the room views and 3D models are renders
of this game treated as a green pixel monitor. The audio is the documentary track
and the atari step sound above, plus generated tape hiss, static and key clicks.


## Ponto de save: LUGAR SEGURO (16/12)

`models/safe-place-post.glb` é o "LullPost Liminal": um canteiro octogonal de
grama com poste de lâmpada, a placa SAFE PLACE, um banco com riscos e uma
caneca. Modelo feito pela Lika com assistência de IA (Blender). É o ponto de
save do solo (um por andar, do 1 ao 10) e o checkpoint das fases do vertical
slice (`js/safe-place.js`, `js/components/save-point.js`,
`js/components/save-hud.js`). Substitui o recorte do homem das cavernas.

Otimizado para o Quest com o glTF-Transform: saíram a mancha escura do chão
(7,2 m, textura de 2048 px), a luz pontual do glTF (a lâmpada brilha pelo
material, sem luz de verdade) e os vetores TANGENT; ficaram 40% das lâminas de
grama (13.800 → 5.400 triângulos); texturas de cor e normal em 512 px JPEG e
rugosidade em 256 px; posições quantizadas. 27,3 MB → 1,2 MB. O banco (com os
riscos) foi aumentado 1,25x a partir do encosto e a caneca 1,6x, para ficar
na proporção do canteiro. No jogo o
modelo é reduzido para caber num bloco livre do labirinto e embaixo do teto
(~65% nas Backrooms, tamanho original nas Poolrooms). Nenhuma entidade entra
no canteiro: o Skin Stealer contorna o bloco e o umibozu perde o rastro.
