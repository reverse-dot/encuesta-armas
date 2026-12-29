"""Turn the filmed frames of the weapon study into the survey's pictures and looping clips.

Usage: python tools/build_media.py <menu frames> <fight frames> [folder for full-size PNG copies]

Frames come from the game repo (tools/web_weapons/totality/film.gd), 25 per second:
  <menu frames>/<model>/<turn>/NNN.png    the hero at rest, seen from three turns
  <fight frames>/<model>/f/NNN.png        the three blows of the combo in a row
Per question, variant and view (1..3) this writes to assets/img/<question>/:
  full   the whole view, close  a crop on the weapon, clip  the same view moving (mp4)
plus one thumb per variant, on the area that changes most between variants.
Needs Pillow, numpy and ffmpeg.
"""
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops

MENU, FIGHT = Path(sys.argv[1]), Path(sys.argv[2])
COPIES = Path(sys.argv[3]) if len(sys.argv) > 3 else None
OUT = Path(__file__).resolve().parent.parent / "assets" / "img"
MODELS = {"mandoble": "eclipse_great_set", "martillo": "eclipse_hammer_set"}
VARIANTS = {"A": "0", "B": "", "C": "2", "D": "3", "E": "4"}
# One entry per view: where its frames are, the still, and the middle of the weapon in it.
MENU_VIEWS = {
    "mandoble": [("45", (431, 390)), ("0", (361, 430)), ("210", (661, 430))],
    "martillo": [("270", (491, 300)), ("45", (531, 310)), ("0", (471, 310))],
}
# The last blow goes first: it takes the wide panel. (first frame, end, still, weapon, wide framing)
FIGHT_VIEWS = {
    "mandoble": [(66, 118, 69, (540, 710), True), (0, 29, 9, (630, 730), False), (29, 66, 36, (640, 730), False)],
    "martillo": [(69, 118, 112, (720, 560), True), (0, 31, 29, (590, 630), False), (31, 69, 33, (550, 660), False)],
}
MENU_BOX = (99, 0, 1089, 756)
MENU_STILL, MENU_RANGE, MENU_BLEND = 44, (4, 90), 8
FIGHT_WIDE, FIGHT_NEAR = (0, 0, 586, 448), (98, 88, 538, 426)  # in game pixels
GAME_PIXEL = 2.25  # size of a game pixel in the fight frames
CLOSE = [(990, 600), (490, 490), (490, 490)]
THUMB_SIDE = {"mandoble-lobby": 240, "mandoble-pelea": 170, "martillo-lobby": 170, "martillo-pelea": 150}
THUMB_VIEW = {"martillo-pelea": 1}  # the view the thumbs come from, the first one if not here
CELL = 10  # differences are measured on a coarse grid


# The hero before the eclipse, without the weapon, for link previews (1200 x 630).
SHARE_BOX = (290, 40, 773, 294)


def load(path):
    return Image.open(path).convert("RGB")


def framed_fight(path, box):
    """Resample to whole game pixels, two screen pixels each, so they stay even."""
    pixels = np.asarray(load(path))
    xs = ((np.arange(box[0], box[2]) + 0.5) * GAME_PIXEL).astype(int)
    ys = ((np.arange(box[1], box[3]) + 0.5) * GAME_PIXEL).astype(int)
    return Image.fromarray(pixels[ys][:, xs].repeat(2, 0).repeat(2, 1))


def crop_around(image, middle, size):
    left, top = (min(max(m - s // 2, 0), full - s) for m, s, full in zip(middle, size, image.size))
    return image.crop((left, top, left + size[0], top + size[1]))


def busiest(images, side):
    """Square of the given size where the variants differ most."""
    total = np.zeros((images[0].height // CELL, images[0].width // CELL))
    for a, b in zip(images, images[1:]):
        small = np.asarray(ImageChops.difference(a, b).convert("L").reduce(CELL), float)
        total += np.where(small > 8, small, 0)[:total.shape[0], :total.shape[1]]
    n = side // CELL
    best = max((total[y:y + n, x:x + n].sum(), -y, -x)
               for y in range(total.shape[0] - n + 1) for x in range(total.shape[1] - n + 1))
    y, x = -best[1] * CELL, -best[2] * CELL
    return x, y, x + side, y + side


def write_clip(frames, path):
    width, height = frames[0].size
    command = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{width}x{height}", "-r", "25",
               "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow",
               "-crf", "23", "-threads", "2", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
               "-movflags", "+faststart", str(path)]
    subprocess.run(command, input=b"".join(f.tobytes() for f in frames), check=True)


def looped(frames, blend):
    """Fade the last frames into the first ones, so the loop has no jump."""
    body, tail = frames[:-blend], frames[-blend:]
    head = [Image.blend(t, b, (i + 1) / (blend + 1)) for i, (t, b) in enumerate(zip(tail, body))]
    return head + body[blend:]


def build(job):
    weapon, scene, variant, i = job
    model = MODELS[weapon] + VARIANTS[variant]
    if scene == "lobby":
        turn, middle = MENU_VIEWS[weapon][i]
        folder = MENU / model / turn
        still = load(folder / f"{MENU_STILL:03d}.png").crop(MENU_BOX)
        full = still
        frames = looped([load(folder / f"{k:03d}.png").crop(MENU_BOX) for k in range(*MENU_RANGE)], MENU_BLEND)
    else:
        first, end, pick, middle, wide = FIGHT_VIEWS[weapon][i]
        folder = FIGHT / model / "f"
        box = FIGHT_WIDE if wide else FIGHT_NEAR
        still = load(folder / f"{pick:03d}.png")
        full = framed_fight(folder / f"{pick:03d}.png", box)
        frames = [framed_fight(folder / f"{k:03d}.png", box) for k in range(first, end)]
    question = f"{weapon}-{scene}"
    target = OUT / question
    close = crop_around(still, middle, CLOSE[i])
    full.save(target / f"{variant}-full{i + 1}.webp", quality=88, method=4)
    close.save(target / f"{variant}-close{i + 1}.webp", quality=88, method=4)
    write_clip(frames, target / f"{variant}-clip{i + 1}.mp4")
    if COPIES:
        folder = COPIES / weapon / "imagenes"
        folder.mkdir(parents=True, exist_ok=True)
        full.save(folder / f"{weapon}_{scene}_vista{i + 1}_{variant}.png")
    return question, variant, i, close


SCENES = [(weapon, scene) for weapon in MODELS for scene in ("lobby", "pelea")]
for weapon, scene in SCENES:
    (OUT / f"{weapon}-{scene}").mkdir(parents=True, exist_ok=True)
with ThreadPoolExecutor(5) as pool:
    built = list(pool.map(build, [(w, s, v, i) for w, s in SCENES for v in VARIANTS for i in range(3)]))
load(MENU / "eclipse_great_set" / "45" / f"{MENU_STILL:03d}.png").crop(MENU_BOX).crop(SHARE_BOX) \
    .resize((1200, 630), Image.NEAREST).save(OUT / "share.png", optimize=True)
for weapon, scene in SCENES:
    question = f"{weapon}-{scene}"
    views = {v: close for q, v, i, close in built if q == question and i == THUMB_VIEW.get(question, 0)}
    thumb = busiest(list(views.values()), THUMB_SIDE[question])
    print(question, "thumb", thumb)
    for variant, image in views.items():
        image.crop(thumb).resize((320, 320), Image.LANCZOS).save(OUT / question / f"{variant}-thumb.webp", quality=88, method=4)
