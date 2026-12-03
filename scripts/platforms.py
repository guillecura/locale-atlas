#!/usr/bin/env python3
"""
Every platform's copy of the flags, made from data/ (scripts/flags.py makes data/ from google/region-flags). Dev-time
only, Python's standard library; the package carries what this writes, so nobody who installs it runs it.

    python3 -I scripts/platforms.py           # writes them all
    python3 -I scripts/platforms.py --check   # changes nothing; fails, naming the files, if any is not what data/ makes

It writes, for each data/flags/<CC>.svg:

- flags/<CC>.svg, a byte-for-byte copy: the web's, at the package's root for npm and jsDelivr
  (locale-atlas/flags/UY.svg, https://cdn.jsdelivr.net/npm/locale-atlas@<version>/flags/UY.svg).
- clients/swift/Sources/LocaleAtlas/Resources/Flags.xcassets/flag-<cc>.imageset: the SVG with its preserved vector,
  named flag-<cc> (flag-uy; the EU's is flag-eu). The SVG declares 48 x 48 points, the size actool rasters it at (1x,
  2x, 3x) for the systems that don't draw the vector: 48 covers an icon, and a catalog of 512-point rasters would weigh
  megabytes.
- clients/android/src/main/res/drawable/locale_atlas_flag_<cc>.xml: a vector drawable of the same square, 48 dp, its
  paths in a 512 viewport: fills, strokes, opacities and even-odd fills become the paths' attributes, gradients
  aapt:attr gradients (API 24+), clip paths clip-path groups. It is the whole square, neither clipped to a circle nor
  ringed: the app does that where it draws (Modifier.clip(CircleShape)), with its own colours. The prefix keeps the
  library's resources apart from an app's own.

And, once, clients/android/src/main/kotlin/io/localeatlas/Flags.kt: the regions with a flag and their drawables, as
Kotlin (a drawable's id is code, not data), which LocaleAtlas.flag reads. Everything else the platforms know (the
countries, the currencies and which region's flag each shows, the names, the collections) is scripts/data.ts's.

data/flags/ holds only what scripts/flags.py writes (paths, a defs of clip paths and gradients, clip-path groups);
anything else stops the script rather than being drawn wrong.
"""
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = os.path.join(ROOT, "data", "flags")
WEB = os.path.join(ROOT, "flags")
XCASSETS = os.path.join(ROOT, "clients", "swift", "Sources", "LocaleAtlas", "Resources", "Flags.xcassets")
DRAWABLE = os.path.join(ROOT, "clients", "android", "src", "main", "res", "drawable")
KOTLIN = os.path.join(ROOT, "clients", "android", "src", "main", "kotlin", "io", "localeatlas", "Flags.kt")

NS = "{http://www.w3.org/2000/svg}"
ANDROID = "http://schemas.android.com/apk/res/android"
AAPT = "http://schemas.android.com/aapt"
SIZE = 512
POINTS = 48  # the asset catalog's declared size, in points
DP = 48  # the drawables' intrinsic size, in dp
SVG_HEAD = f'<svg xmlns="http://www.w3.org/2000/svg" width="{SIZE}" height="{SIZE}" viewBox="0 0 {SIZE} {SIZE}">'
PATH_ATTRS = {"d", "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-linejoin",
              "stroke-linecap", "stroke-miterlimit"}


class Unexpected(Exception):
    pass


def local(el):
    if not el.tag.startswith(NS):
        raise Unexpected(f"<{el.tag}>")
    return el.tag[len(NS):]


def url(value):
    m = re.fullmatch(r"url\(#([^)\s]+)\)", value or "")
    if not m:
        raise Unexpected(f"a reference {value!r}")
    return m.group(1)


def argb(rgb, opacity):
    """#rrggbb with an opacity as Android's #aarrggbb (#rrggbb when opaque)."""
    a = round(float(opacity) * 255)
    return rgb if a >= 255 else "#%02x%s" % (a, rgb[1:])


def drawable(text, code):
    """A data/flags SVG as an Android vector drawable."""
    root = ET.fromstring(text)
    if local(root) != "svg" or root.get("viewBox") != f"0 0 {SIZE} {SIZE}":
        raise Unexpected("not a 512 square")
    clips, gradients = {}, {}
    for el in root.iter():
        tag = local(el)
        if tag == "clipPath":
            paths = list(el)
            if len(paths) != 1 or local(paths[0]) != "path" or set(paths[0].attrib) != {"d"}:
                raise Unexpected("a clipPath that isn't one path")
            clips[el.get("id")] = paths[0].get("d")
        elif tag in ("linearGradient", "radialGradient"):
            if el.get("gradientUnits") != "userSpaceOnUse":
                raise Unexpected("a gradient not in user space")
            gradients[el.get("id")] = el
    lines = []
    uses_aapt = False

    def walk(parent, depth):
        nonlocal uses_aapt
        pad = "    " * depth
        for el in parent:
            tag = local(el)
            if tag == "defs" and depth == 1:
                continue
            if tag == "g":
                if set(el.attrib) != {"clip-path"}:
                    raise Unexpected("a group that isn't a clip")
                lines.append(pad + "<group>")
                lines.append(pad + f'    <clip-path android:pathData="{clips[url(el.get("clip-path"))]}" />')
                walk(el, depth + 1)
                lines.append(pad + "</group>")
                continue
            if tag != "path":
                raise Unexpected(f"<{tag}>")
            a = el.attrib
            if set(a) - PATH_ATTRS:
                raise Unexpected(f"path attributes {sorted(set(a) - PATH_ATTRS)}")
            attrs = []
            fill = a.get("fill", "#000000")  # SVG's default fill is black; a drawable's is none
            gradient = None
            if fill.startswith("url("):
                gradient = gradients[url(fill)]
            elif fill != "none":
                attrs.append(f'android:fillColor="{fill}"')
            if fill != "none":
                if "fill-opacity" in a:
                    attrs.append(f'android:fillAlpha="{a["fill-opacity"]}"')
                if a.get("fill-rule") == "evenodd":
                    attrs.append('android:fillType="evenOdd"')
            if "stroke" in a:
                attrs.append(f'android:strokeColor="{a["stroke"]}"')
                attrs.append(f'android:strokeWidth="{a["stroke-width"]}"')
                for svg_name, name in (("stroke-opacity", "strokeAlpha"), ("stroke-linejoin", "strokeLineJoin"),
                                       ("stroke-linecap", "strokeLineCap"), ("stroke-miterlimit", "strokeMiterLimit")):
                    if svg_name in a:
                        attrs.append(f'android:{name}="{a[svg_name]}"')
            attrs.append(f'android:pathData="{a["d"]}"')
            if gradient is None:
                lines.append(pad + "<path " + " ".join(attrs) + " />")
                continue
            uses_aapt = True
            g = gradient.attrib
            if local(gradient) == "linearGradient":
                head = (f'<gradient android:type="linear" android:startX="{g["x1"]}" android:startY="{g["y1"]}" '
                        f'android:endX="{g["x2"]}" android:endY="{g["y2"]}">')
            else:
                head = (f'<gradient android:type="radial" android:centerX="{g["cx"]}" android:centerY="{g["cy"]}" '
                        f'android:gradientRadius="{g["r"]}">')
            lines.append(pad + "<path " + " ".join(attrs) + ">")
            lines.append(pad + '    <aapt:attr name="android:fillColor">')
            lines.append(pad + "        " + head)
            for stop in gradient:
                color = argb(stop.get("stop-color"), stop.get("stop-opacity", "1"))
                lines.append(pad + f'            <item android:offset="{stop.get("offset")}" android:color="{color}" />')
            lines.append(pad + "        </gradient>")
            lines.append(pad + "    </aapt:attr>")
            lines.append(pad + "</path>")

    walk(root, 1)
    ns = f'xmlns:android="{ANDROID}"' + (f'\n    xmlns:aapt="{AAPT}"' if uses_aapt else "")
    body = "\n".join(lines)
    return f"""<?xml version="1.0" encoding="utf-8"?>
<!-- locale-atlas data/flags/{code}.svg, made by scripts/platforms.py: edit the scripts, not this. -->
<vector {ns}
    android:width="{DP}dp"
    android:height="{DP}dp"
    android:viewportWidth="{SIZE}"
    android:viewportHeight="{SIZE}">
{body}
</vector>
"""


def contents(value):
    return json.dumps(value, indent=2) + "\n"


def kotlin(codes):
    """The regions with a flag and their drawables, for clients/android's LocaleAtlas."""
    regions = "\n".join(f'    "{c}",' for c in codes)
    flags = "\n".join(f'    "{c}" to R.drawable.locale_atlas_flag_{c.lower()},' for c in codes)
    return f"""// Made by scripts/platforms.py from data/flags/: edit that and rerun it, not this.
package io.localeatlas

/** Every region with a flag, its code in upper case, sorted. */
internal val REGIONS: List<String> = listOf(
{regions}
)

/** Each region's flag. */
internal val FLAGS: Map<String, Int> = mapOf(
{flags}
)
"""


def outputs():
    """Every file this makes, by path, with its text; and the folders it owns, with the names it makes there."""
    files = {}
    codes = sorted(f[:-4] for f in os.listdir(DATA) if f.endswith(".svg"))
    if not codes:
        sys.exit("data/flags/ is empty: run scripts/flags.py first")
    files[os.path.join(XCASSETS, "Contents.json")] = contents({"info": {"author": "xcode", "version": 1}})
    for code in codes:
        with open(os.path.join(DATA, code + ".svg"), encoding="utf-8") as f:
            text = f.read()
        if not text.startswith(SVG_HEAD + "\n"):
            sys.exit(f"data/flags/{code}.svg doesn't start as scripts/flags.py writes it")
        cc = code.lower()
        files[os.path.join(WEB, code + ".svg")] = text
        imageset = os.path.join(XCASSETS, f"flag-{cc}.imageset")
        files[os.path.join(imageset, cc + ".svg")] = text.replace(
            f'width="{SIZE}" height="{SIZE}"', f'width="{POINTS}" height="{POINTS}"', 1)
        files[os.path.join(imageset, "Contents.json")] = contents({
            "images": [{"filename": cc + ".svg", "idiom": "universal"}],
            "info": {"author": "xcode", "version": 1},
            "properties": {"preserves-vector-representation": True},
        })
        try:
            files[os.path.join(DRAWABLE, f"locale_atlas_flag_{cc}.xml")] = drawable(text, code)
        except Unexpected as e:
            sys.exit(f"data/flags/{code}.svg: {e}")
    files[KOTLIN] = kotlin(codes)
    return files


def owned(path):
    """Whether a file on disk is one this script makes (so one it no longer makes is stale)."""
    if os.path.dirname(path) == WEB:
        return path.endswith(".svg")
    if path.startswith(XCASSETS + os.sep):
        return True
    if os.path.dirname(path) == DRAWABLE:
        return os.path.basename(path).startswith("locale_atlas_flag_")
    return False


def on_disk():
    found = []
    for folder in (WEB, XCASSETS, DRAWABLE):
        for base, _, names in os.walk(folder):
            found += [os.path.join(base, n) for n in names if n != ".DS_Store"]
    return [p for p in found if owned(p)]


def main(check):
    files = outputs()
    stale = sorted(set(on_disk()) - set(files))
    changed = []
    for path, text in sorted(files.items()):
        try:
            with open(path, encoding="utf-8") as f:
                same = f.read() == text
        except FileNotFoundError:
            same = False
        if not same:
            changed.append(path)
    if check:
        if changed or stale:
            for p in changed:
                print(f"not what data/ makes: {os.path.relpath(p, ROOT)}", file=sys.stderr)
            for p in stale:
                print(f"stale: {os.path.relpath(p, ROOT)}", file=sys.stderr)
            sys.exit("run python3 -I scripts/platforms.py")
        print(f"{len(files)} files, all as data/ makes them")
        return
    for path in changed:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            f.write(files[path])
    for path in stale:
        os.remove(path)
        folder = os.path.dirname(path)
        if folder.startswith(XCASSETS + os.sep) and not os.listdir(folder):
            os.rmdir(folder)
    print(f"{len(files)} files: {len(changed)} written, {len(stale)} removed")


if __name__ == "__main__":
    args = sys.argv[1:]
    if args not in ([], ["--check"]):
        sys.exit(__doc__)
    main(args == ["--check"])
