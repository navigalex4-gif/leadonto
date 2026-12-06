"""Bake photographic coach poses for the browser compositor (numpy, Pillow, scipy)."""

import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import binary_propagation, map_coordinates

ROOT = Path(__file__).resolve().parents[1] / "artifacts/edubharat"
PHOTOS = ROOT / "public/images/speaking"
LANDMARKS = ROOT / "src/components/avatar/portrait-landmarks.json"
SIZE = 384
Y, X = np.mgrid[:SIZE, :SIZE]


def fade(value):
    value = np.clip(value, 0, 1)
    return value * value * (3 - 2 * value)


def pose(photo, rig, amount):
    sx, sy = X.astype(float), Y.astype(float)
    eye_y = round(sum(y for _, y in rig["eyes"]) / 2)
    for ex, ey in rig["eyes"]:
        dx, dy = X - ex, Y - ey
        eye_width = np.exp(-((dx / 9.4) ** 4))
        # As the upper lid descends, its photographic texture fills the iris.
        lash = -3.6 + 6.2 * amount * eye_width
        source_y = np.where(dy < lash,
                            -7 + (dy + 7) * 3.4 / (lash + 7),
                            -3.6 + (dy - lash) * 8.6 / (5 - lash))
        sy += np.where((dy > -7) & (dy < 5), source_y - dy, 0)
        brow = np.exp(-((dx / 12) ** 2) - ((dy + 12) / 5) ** 2)
        sy += amount * 3.6 * brow * fade((eye_y - 6 - Y) / 3)

    mx, my = rig["mouth"]
    dx, dy = X - mx, Y - my
    lip = np.exp(-((dx / 18) ** 4))
    # Hold the upper teeth and lower the lip and chin. The newly exposed
    # interior is shaded separately to avoid stretching a row of white teeth.
    opening = 8 * amount * lip
    lip_mask = fade((dy + 4) / 4) * np.exp(-(np.maximum(dy - opening, 0) / 15) ** 2)
    sy -= np.minimum(np.maximum(dy, 0), opening) * lip_mask
    sx += dx * 0.10 * amount * np.exp(-(dx / 20) ** 2 - (dy / 11) ** 2)

    if "wrists" in rig:
        # The photograph supplies the resting pose and desk contact shadows.
        # Roll the fingers about the heel of the hand. The wrist, forearm and
        # elbow remain planted, including when the opposite hand gestures.
        for side, (wx, wy) in zip((-1, 1), rig["wrists"]):
            px, py = X - wx, Y - wy
            inward = -side * px
            weight = fade((inward + 3) / 28) * fade((106 - inward) / 29)
            weight *= np.exp(-(py / 36) ** 4) * fade(side * (X - SIZE / 2) / 9)
            angle = side * 0.20 * amount * weight
            sx += (np.cos(angle) - 1) * px + np.sin(angle) * py
            sy += -np.sin(angle) * px + (np.cos(angle) - 1) * py
    else:
        silhouette = photo.min(axis=2) < 243
        left_edge = silhouette.argmax(axis=1)[:, None]
        right_edge = SIZE - 1 - silhouette[:, ::-1].argmax(axis=1)[:, None]
        inside_sleeve = fade(np.minimum(X - left_edge, right_edge - X) / 32)
        for side, (hx, hy) in zip((-1, 1), rig["hands"]):
            # Rotate each forearm about its elbow, with a soft transition into
            # the sleeve. Pin the center seam, hips and edges of the white stage.
            pivot_x = hx + side * 47
            pivot_y = min(hy + 57, 372)
            # A lowered forearm at rest, a wrist-led open gesture at full reach.
            # Keep the fingertips together as a unit as the wrist flexes.
            angle = side * (amount - 0.50) * 0.52
            weight = np.exp(-(((X - hx) / 86) ** 4 + ((Y - hy) / 103) ** 4))
            weight *= fade(side * (X - SIZE / 2) / 48) * fade((Y - (hy - 102)) / 41)
            weight *= fade((SIZE - 1 - Y) / 23)
            weight *= inside_sleeve
            a = weight * angle
            px, py = X - pivot_x, Y - pivot_y
            sx += (np.cos(a) - 1) * px + np.sin(a) * py
            sy += -np.sin(a) * px + (np.cos(a) - 1) * py
            palm = np.exp(-(((X - hx) / 45) ** 4 + ((Y - hy) / 49) ** 4))
            wrist_angle = side * (amount - 0.48) * 0.20 * palm * weight
            sx += np.sin(wrist_angle) * (Y - hy - 22)
            sy -= np.sin(wrist_angle) * (X - hx)
    result = np.stack([map_coordinates(channel, [sy, sx], order=1, mode="nearest")
                       for channel in photo.transpose(2, 0, 1)], axis=-1).astype(float)
    cavity = fade(dy / 1.4) * fade((opening - dy) / 1.6) * lip
    result *= (1 - cavity[..., None] * np.array([0.56, 0.73, 0.69]))
    return Image.fromarray(np.uint8(np.clip(result, 0, 255)))


def remove_backdrop(image):
    # Only the near-white field connected to the outside is background.
    # Preserve highlights enclosed by skin, hair and clothing.
    rgb = np.asarray(image)
    light = rgb.min(axis=2)
    eligible = light >= 245
    seed = np.zeros_like(eligible)
    seed[[0, -1], :] = eligible[[0, -1], :]
    seed[:, [0, -1]] = eligible[:, [0, -1]]
    exterior = binary_propagation(seed, mask=eligible)
    alpha = np.where(exterior, 255 * (1 - fade((light.astype(float) - 245) / 6)), 255)
    return Image.fromarray(np.dstack((rgb, alpha.astype(np.uint8))))


if __name__ == "__main__":
    for name, rig in json.loads(LANDMARKS.read_text()).items():
        seated = "wrists" in rig
        source = PHOTOS / (f"{name}-rest.webp" if seated else f"{name}.webp")
        rgba = Image.open(source).convert("RGBA")
        white = Image.new("RGB", rgba.size, "white")
        white.paste(rgba, mask=rgba.getchannel("A"))
        photo = np.asarray(white)
        atlas = Image.new("RGBA", (SIZE * 3, SIZE * 3))
        for frame in range(9):
            tile = remove_backdrop(pose(photo, rig, frame / 8))
            atlas.paste(tile, (frame % 3 * SIZE, frame // 3 * SIZE))
            if frame == 0 and not seated:
                tile.save(PHOTOS / f"{name}-rest.webp", quality=87, method=6)
        atlas.save(PHOTOS / f"{name}-poses.webp", quality=83, method=6)
