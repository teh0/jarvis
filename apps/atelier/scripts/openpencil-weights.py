# Static weights of OpenPencil's bundled variable fonts, for Jarvis's design door (main/designEditor.ts).
#
# Why: OpenPencil 0.8.5's web editor draws a bundled family (Manrope, Inter...) with one CanvasKit typeface made from
# its variable .ttf, and CanvasKit 0.40 has no way to set a variation on a CK.Font: every weight came out at the
# font's default instance (Manrope ExtraLight, Inter never bold). The door's patched bridge picks one of these static
# instances instead, by family and nearest weight.
#
# Writes <out>/<File>-<weight>.ttf for 100..900 by 100 within each font's wght range, every other axis at its
# default, and <out>/manifest.json: { "<family, ASCII-lowercased>": { "<weight>": "<file>" } }.
# The CJK faces (tens of MB each) are left out: nine copies would weigh hundreds of MB.
#   uv run --with fonttools python scripts/openpencil-weights.py <web-bundle>/assets/fonts <out>
import json
import os
import sys

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

MAX_SOURCE_BYTES = 5 * 1024 * 1024


def family_of(font):
    name = font["name"]
    for name_id in (16, 1):
        record = name.getDebugName(name_id)
        if record:
            return record.strip()
    return None


def main(src, out):
    os.makedirs(out, exist_ok=True)
    manifest = {}
    for entry in sorted(os.listdir(src)):
        path = os.path.join(src, entry)
        if not entry.endswith(".ttf") or os.path.getsize(path) > MAX_SOURCE_BYTES:
            continue
        font = TTFont(path)
        axes = {a.axisTag: a for a in font["fvar"].axes} if "fvar" in font else {}
        family = family_of(font)
        if "wght" not in axes or not family:
            continue
        wght = axes["wght"]
        stem = entry[: -len(".ttf")]
        faces = {}
        for weight in range(100, 1000, 100):
            if not wght.minValue <= weight <= wght.maxValue:
                continue
            name = f"{stem}-{weight}.ttf"
            target = os.path.join(out, name)
            if not os.path.exists(target):
                limits = {tag: axis.defaultValue for tag, axis in axes.items()}
                limits["wght"] = weight
                instantiateVariableFont(TTFont(path), limits).save(target)
            faces[str(weight)] = name
        manifest["".join(c.lower() if "A" <= c <= "Z" else c for c in family)] = faces
        print(f"· {family}: {', '.join(faces)}")
    with open(os.path.join(out, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
