"""Slice the weapon study renders into web-ready WebP files.

Usage: python tools/build_images.py <estudio_armas folder>

Each `pregunta_*` composite holds three panels (one wide, two square); each
`extra_*` file is one full-body angle. Per question and variant this writes:
  thumb     tight square on the area that changes most between variants
  close1..3 the three panels of the composite
  full1..3  the full-body angles
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageChops

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / "assets" / "img"
QUESTIONS = [("mandoble", "lobby", 1), ("mandoble", "pelea", 2),
             ("martillo", "lobby", 3), ("martillo", "pelea", 4)]
PANELS = [(0, 0, 990, 600), (0, 610, 490, 1100), (500, 610, 990, 1100)]
THUMB_SIDE = {("mandoble", "lobby"): 240, ("mandoble", "pelea"): 140, ("martillo", "lobby"): 130, ("martillo", "pelea"): 130}
CELL = 10  # differences are measured on a coarse grid


def difference_grid(images):
    """Rows of how much each cell changes from one variant to the next."""
    total = [[0] * (images[0].width // CELL) for _ in range(images[0].height // CELL)]
    for a, b in zip(images, images[1:]):
        small = ImageChops.difference(a, b).convert("L").reduce(CELL)
        for y, row in enumerate(total):
            for x in range(len(row)):
                value = small.getpixel((x, y))
                row[x] += value if value > 8 else 0
    return total


def busiest(grid, width, height):
    """Box of the given size that contains the most change."""
    w, h = round(width / CELL), round(height / CELL)
    best = max(((sum(sum(row[x:x + w]) for row in grid[y:y + h]), -y, -x)
                for y in range(len(grid) - h + 1) for x in range(len(grid[0]) - w + 1)))
    y, x = -best[1] * CELL, -best[2] * CELL
    return x, y, x + w * CELL, y + h * CELL


jobs = []
for weapon, scene, number in QUESTIONS:
    folder = OUT / f"{weapon}-{scene}"
    folder.mkdir(parents=True, exist_ok=True)
    wides = {}
    for directory in sorted((SRC / weapon).iterdir()):
        variant = directory.name[0]
        sheet = Image.open(directory / f"pregunta_{number}_{weapon}_{scene}_{variant}.png").convert("RGB")
        wides[variant] = sheet.crop(PANELS[0])
        for i, box in enumerate(PANELS, 1):
            jobs.append((sheet.crop(box), folder / f"{variant}-close{i}.webp"))
        for i in (1, 2, 3):
            full = Image.open(directory / f"extra_{weapon}_{scene}_vista{i}_{variant}.png").convert("RGB")
            jobs.append((full, folder / f"{variant}-full{i}.webp"))
    grid = difference_grid(list(wides.values()))
    side = THUMB_SIDE[weapon, scene]
    thumb = busiest(grid, side, side)
    print(folder.name, "thumb", thumb)
    for variant, image in wides.items():
        jobs.append((image.crop(thumb).resize((320, 320), Image.LANCZOS), folder / f"{variant}-thumb.webp"))
    if number == 1:
        # Weapon-free strip, so the intro does not favour any variant.
        jobs.append((wides["A"].crop((0, 0, 990, 236)), OUT / "intro.webp"))

with ThreadPoolExecutor(6) as pool:
    list(pool.map(lambda job: job[0].save(job[1], "WEBP", quality=90, method=4), jobs))
