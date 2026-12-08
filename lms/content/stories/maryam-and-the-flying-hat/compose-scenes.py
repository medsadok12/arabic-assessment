"""Reproduce the shared reader's contain-fit transparent scene layers.

These fallbacks use the very same independent sprite positions and foreground
polygons as the interactive scene, so loading does not swap the illustration.
Run from any directory with Python/Pillow after editing scene-layout.json.
"""
import json
import argparse
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageOps


HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[2] / "public"
PLAN = json.loads((HERE / "scene-layout.json").read_text())
STORY = json.loads((HERE / "story.json").read_text())
WIDTH, HEIGHT = PLAN["canvas"]["width"], PLAN["canvas"]["height"]


def item_layer(item):
    sprite = Image.open(PUBLIC / item["imageUrl"].lstrip("/")).convert("RGBA")
    frame = (round(item["width"] * WIDTH / 100), round(item["height"] * HEIGHT / 100))
    fitted = ImageOps.contain(sprite, frame, Image.Resampling.LANCZOS)
    left = round(item["x"] * WIDTH / 100 + (frame[0] - fitted.width) / 2)
    top = round(item["y"] * HEIGHT / 100 + (frame[1] - fitted.height) / 2)
    layer = Image.new("RGBA", (WIDTH, HEIGHT))
    layer.alpha_composite(fitted, (left, top))
    return layer


def render(page):
    canvas = Image.new("RGBA", (WIDTH, HEIGHT), "white")
    layers = []
    for item in page["config"]["items"]:
        if not item["enabled"] or not item["imageEnabled"]:
            continue
        layer = item_layer(item)
        layers.append((item["zIndex"], layer))
        if item.get("foreground"):
            polygon = [
                ((item["x"] + x * item["width"] / 100) * WIDTH / 100,
                 (item["y"] + y * item["height"] / 100) * HEIGHT / 100)
                for x, y in item["foreground"]
            ]
            mask = Image.new("L", (WIDTH, HEIGHT))
            ImageDraw.Draw(mask).polygon(polygon, fill=255)
            foreground = layer.copy()
            foreground.putalpha(ImageChops.multiply(layer.getchannel("A"), mask))
            layers.append((item["foregroundZ"], foreground))
    for _, layer in sorted(layers, key=lambda entry: entry[0]):
        canvas.alpha_composite(layer)
    output = PUBLIC / STORY["pages"][page["number"] - 1]["image"].lstrip("/")
    canvas.convert("RGB").save(output, quality=95, method=6)
    return canvas.convert("RGB")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--pages", nargs="+", type=int, default=list(range(1, 8)))
    selected = set(parser.parse_args().pages)
    frames = [render(page) if page["number"] in selected else
              Image.open(PUBLIC / STORY["pages"][page["number"] - 1]["image"].lstrip("/")).convert("RGB")
              for page in PLAN["pages"]]
    sheet = Image.new("RGB", (1200, 900), "#eeeeee")
    draw = ImageDraw.Draw(sheet)
    for index, frame in enumerate(frames):
        left, top = (index % 4) * 300, (index // 4) * 450
        sheet.paste(ImageOps.contain(frame, (300, 400)), (left, top + 25))
        draw.text((left + 15, top + 8), f"Page {index + 1}", fill="black")
    sheet.save("/tmp/maryam-scenes-qa.jpg", quality=95)
