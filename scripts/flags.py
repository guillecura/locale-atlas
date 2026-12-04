#!/usr/bin/env python3
"""
The flags' pipeline, from a google/region-flags checkout to data/: one square, circle-ready flag for every region the
checkout has a flag for (its svg/<CC>.svg with a two-letter code: the 249 ISO 3166-1 regions and AC, CP, DG, EA, EU, IC,
TA, UN and XK), and data/flags.json, what each one is made from. Dev-time only, Python's standard library.

    python3 -I scripts/flags.py <region-flags checkout> [<out>]     # <out>: data/ by default
    # then: python3 -I scripts/platforms.py

data/flags/ is made from region-flags at commit 0e84c211b1aa531d829867aab35bed35822796ff (REGION_FLAGS_COMMIT): a
checkout of another commit may draw other flags, and one whose flag no longer has a colour RECOLOUR replaces stops.

google/region-flags (https://github.com/google/region-flags) holds Wikimedia Commons' flags as svg/<CC>.svg, each one
public domain or exempt from copyright (its COPYING names the exempt ones, under their nations' laws). Where the
checkout's flag is out of date, this script draws the flag instead (DRAWN), from the words of its law or specification
and, where they are silent, the measures of the flag before it: no other drawing is copied. Where only its colours are,
the checkout's drawing is kept with the colours of the flag's law or standard (RECOLOUR). Where the law gives a colour
as a Pantone or CIE value, or leaves a measure out, the sRGB value or measure is the one Wikipedia's or Flags of the
World's reading of it gives (each cited where it is used): facts only, no drawing. Where the checkout's flag is
withdrawn from official use and contested, the flag the region flies officially, another region's, is read in its
place (FLOWN: Martinique, France's tricolour). The owner's decisions on flags whose currency is questioned are noted
with each (DECISIONS), and so is a flag kept as the checkout has it where another also stands for the place (KEPT).
The package is MIT.

Each flag is the square of its SVG that is as tall as the flag: centred, or at the hoist where the flag's mark is there
or in the canton (CROP), or at the fly. Nepal's pennant, which doesn't fill its square, sits on white, and Sint
Maarten's halves, which meet off the pixel grid, on its blue (GROUND). The square is flattened into plain paths in a
512 x 512 viewBox (uses, transforms, percentages, nested viewports and the viewport resolved), so what is left is
paths, fills, strokes, clip paths and gradients, which a browser, CoreSVG and Android's vector drawables draw alike (a
gradient on a hairline stroke, which they don't, is drawn in its mean colour). Anything else a flag would need (images,
masks, patterns, filters, dashes, text other than TEXT's) stops the script. Shapes wholly outside the square are
dropped: the whole square is kept, not only what the inscribed circle shows. Ids are prefixed with the flag's code
(flag-uy-c0), so several flags can sit inline in one page. Each file is written as small as it can be without moving a
point (path_data, styled): one line, no comment, the shortest path syntax with every number as it is, and consecutive
paths' common style on a group; each path is read back, and its style checked after grouping, before it is written
(written, as_drawn).

data/flags.json says, per region: its code, its source (the checkout's file, or this script), the crop, and notes
(exempt from copyright rather than public domain, per COPYING; drawn here; recoloured; a background added; text left
out; a decision; a flag kept where another also stands for the place). Re-running the script on the same checkout
writes the same bytes.
"""
import io
import json
import math
import os
import re
import sys
import xml.etree.ElementTree as ET

# The google/region-flags commit data/flags/ is made from.
REGION_FLAGS_COMMIT = "0e84c211b1aa531d829867aab35bed35822796ff"

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = os.path.join(ROOT, "data")

# Where each flag's square sits when not centred (region-flags' codes): at the hoist where the flag's mark is there or in
# the canton (the Sun of May, the stars and stripes' canton, Greece's cross, Malta's George Cross, Australia's Union
# Jack over its Commonwealth star and Niue's over its stars, the hoist triangles' and bands' emblems, the arms Spain,
# Portugal, Slovakia and Slovenia set toward the hoist, Greenland's disc, the Cocos Islands' palm disc, New Caledonia's
# disc), at the fly where it is there (Rwanda's sun, Zambia's eagle, American Samoa's eagle, the Vatican's keys, Wallis
# and Futuna's saltire). Every ensign whose mark (its arms, its stars, its palm and crown) a centred square cuts at the
# circle's edge goes to the fly, so the circle shows the mark whole: Anguilla, Ascension, Bermuda, the Cayman Islands,
# the Falklands, Fiji, Montserrat, Pitcairn, Saint Helena, South Georgia, Tristan da Cunha, Turks and Caicos, the
# British Virgin Islands; New Zealand's Southern Cross, the Cook Islands' ring of stars, Tuvalu's stars (but the one in
# the flag's top corner, which no circle in the square holds) and the British Indian Ocean Territory's and Diego
# Garcia's palm and crown. Qatar is centred: its serration on the maroon, where at the hoist the
# circle was nearly all white. Wallis and Futuna's square at the fly keeps the corner of the canton's white border, a
# thin white L at the circle's top left: kept, for the saltire whole. Chosen by looking at each one in a circle; a
# territory that flies its country's flag (EA, HM, UM, and MQ, FLOWN) takes its country's crop.
CROP = {
    "AE": "hoist", "AU": "hoist", "AW": "hoist", "BS": "hoist", "BY": "hoist", "CC": "hoist", "CD": "hoist",
    "CF": "hoist", "CL": "hoist", "CN": "hoist", "CU": "hoist", "CV": "hoist", "CW": "hoist", "CZ": "hoist",
    "DJ": "hoist", "EA": "hoist", "ER": "hoist", "ES": "hoist", "GL": "hoist", "GR": "hoist", "GW": "hoist",
    "HM": "hoist", "JO": "hoist", "KM": "hoist", "KP": "hoist", "KW": "hoist", "LI": "hoist", "LR": "hoist",
    "MG": "hoist", "MH": "hoist", "MN": "hoist", "MT": "hoist", "MY": "hoist", "MZ": "hoist", "NA": "hoist",
    "NC": "hoist", "NR": "hoist", "NU": "hoist", "OM": "hoist", "PH": "hoist", "PR": "hoist", "PS": "hoist",
    "PT": "hoist", "SB": "hoist", "SC": "hoist", "SD": "hoist", "SG": "hoist", "SI": "hoist", "SK": "hoist",
    "SS": "hoist", "ST": "hoist", "SX": "hoist", "TG": "hoist", "TL": "hoist", "TM": "hoist", "TO": "hoist",
    "TW": "hoist", "UM": "hoist", "US": "hoist", "UY": "hoist", "UZ": "hoist", "VU": "hoist", "WS": "hoist",
    "ZA": "hoist", "ZW": "hoist",
    "AC": "fly", "AI": "fly", "AS": "fly", "BM": "fly", "CK": "fly", "DG": "fly", "FJ": "fly", "FK": "fly",
    "GS": "fly", "IO": "fly", "KY": "fly", "MS": "fly", "NZ": "fly", "PN": "fly", "RW": "fly", "SH": "fly",
    "TA": "fly", "TC": "fly", "TV": "fly", "VA": "fly", "VG": "fly", "WF": "fly", "ZM": "fly",
}
# Flags that sit on a colour, and what it is behind: Nepal's pennant doesn't fill its square; Sint Maarten's red and
# blue halves meet a third of a unit below the square's middle, off the pixel grid at an app's sizes, where antialiasing
# would let the page show through the seam (CoreSVG at 48 points does).
GROUND = {
    "NP": ("#ffffff", "a flag that doesn't fill its square"),
    "SX": ("#012a87", "its red and blue halves, so the page doesn't show through where they meet"),
}
# Flags whose source sets some of its drawing as text, which depends on the reader's fonts: left out, and why it may be.
TEXT = {
    "GS": "the motto on the scroll under the arms (LEO TERRAM PROPRIAM PROTEGAT), a few pixels tall in an app's flag",
}

# Flags whose drawing in the checkout is current but whose colours are not: the law's or the government's colours, each
# old colour replaced wherever the flag uses it (fills, strokes, gradient stops). Each flag takes all its colours from
# the one source, so a shade within a hair of the old one changes too.
#
# Australia (and Heard Island and McDonald Islands, whose flag it is): Pantone 280 C and 185 C, given by the Department
# of the Prime Minister and Cabinet, in the RGB of the Australian Government's Style Manual, 0-27-105 and 229-0-39
# (Wikipedia's table, https://en.wikipedia.org/wiki/Flag_of_Australia). region-flags has Commons' old approximations.
AUSTRALIA_BLUE, AUSTRALIA_RED = "#001b69", "#e50027"
# The Bahamas: the colours the government fixed in 2006, Pantone 3145 and 123 with black (Flags of the World, after
# Strachan, Flying the Pride, 2010: https://www.crwflags.com/fotw/flags/bs.html), in Pantone's sRGB as Wikipedia gives
# them (https://en.wikipedia.org/wiki/Flag_of_the_Bahamas). region-flags has the 1973-2006 shades. Its triangle, an
# equilateral one, is kept; the 2006 book may set the apex at 40% of the length instead (B. Ellis on Flags of the World:
# not confirmed), which a hoist square shows the same.
BAHAMAS_AQUAMARINE, BAHAMAS_GOLD = "#00778b", "#ffc72c"
# (Belize is not here: its 2019 standard, not law, redrew the arms and their colours as well as the field's, so new
# field colours on the 1981 arms would be neither flag. It stays as region-flags has it; see DECISIONS.)
# Costa Rica: Law 10178 of 11 May 2022, Pantone Reflex Blue C and 485 C, in Pantone's sRGB as Wikipedia's table gives
# them (https://en.wikipedia.org/wiki/Flag_of_Costa_Rica).
COSTA_RICA_BLUE, COSTA_RICA_RED = "#001489", "#da291c"
# Estonia: PANTONE 285 C, the law of 7 July 1992 on the state flag's reference images, as the Estonian and English
# Wikipedia's tables give it (https://et.wikipedia.org/wiki/Eesti_lipp, https://en.wikipedia.org/wiki/Flag_of_Estonia).
ESTONIA_BLUE = "#0072ce"
# Finland: Government Decision 827/1993, blue CIE x 0.1856, y 0.1696, Y 5.86 (L* 29.06, a* 7.24, b* -36.98), as
# Wikipedia's table gives it in sRGB (https://en.wikipedia.org/wiki/Flag_of_Finland); its Lab is within 0.3 of the
# decision's.
FINLAND_BLUE = "#18447e"
# Iceland: the Prime Minister's Office's notice on the flag's colours, no. 6 of 23 January 1991, RGB 2-82-156 and
# 220-30-53 (Wikipedia's table, https://en.wikipedia.org/wiki/Flag_of_Iceland).
ICELAND_BLUE, ICELAND_RED = "#02529c", "#dc1e35"
# Panama: Executive Decree 337 of 22 December 2017 (the 'Manual de procedimiento, diseño y uso de los símbolos de la
# nación'), Pantone 295 C at RGB 7-35-87 and Pantone 187 C at RGB 218-18-26 (Wikipedia's table,
# https://en.wikipedia.org/wiki/Flag_of_Panama; https://www.crwflags.com/fotw/flags/pa.html).
PANAMA_BLUE, PANAMA_RED = "#072357", "#da121a"
# Saudi Arabia: Pantone 3425 C, RGB 0/84/48, the Ministry of Culture's 'The guideline for the use of the Saudi Arabian
# flag' (its file is dated 2023), as Wikipedia gives it (https://en.wikipedia.org/wiki/Flag_of_Saudi_Arabia).
SAUDI_GREEN = "#005430"
# South Korea: the colours specified in May 2011, CIE red x 0.5640, y 0.3194, Y 15.3 and blue x 0.1556, y 0.1354, Y 6.5,
# which convert (D65) to these, as Wikipedia gives them (https://en.wikipedia.org/wiki/Flag_of_South_Korea).
# region-flags has the 1997-2011 shades, those of Commons' 'Flag of South Korea (1997–2011)'.
KOREA_RED, KOREA_BLUE = "#cd2e3a", "#0047a0"
# Spain (and Ceuta and Melilla, which fly it): Real Decreto 441/1981, red CIE x 0.614, y 0.320, Y 9.5 and yellow
# x 0.486, y 0.469, Y 56.7 (illuminant C), as Wikipedia converts them (https://en.wikipedia.org/wiki/Flag_of_Spain). The
# red is the one region-flags' own drawing of the arms already uses.
SPAIN_RED, SPAIN_YELLOW = "#ad1519", "#fabd00"
# The United Nations: PMS 2925, standardised in the UN's 2020 brand guide ('UN Brand Identity' quick guide, as
# Wikipedia cites it: https://en.wikipedia.org/wiki/Flag_of_the_United_Nations). region-flags has the older PMS 279.
UN_BLUE = "#009edb"
RECOLOUR = {
    "AU": {"#00008b": AUSTRALIA_BLUE, "#ff0000": AUSTRALIA_RED},
    "BS": {"#00abc9": BAHAMAS_AQUAMARINE, "#fae042": BAHAMAS_GOLD},
    "CR": {"#002b7f": COSTA_RICA_BLUE, "#ce1126": COSTA_RICA_RED},
    "EA": {"#c60b1e": SPAIN_RED, "#ffc400": SPAIN_YELLOW},
    "EE": {"#4891d9": ESTONIA_BLUE},
    "ES": {"#c60b1e": SPAIN_RED, "#ffc400": SPAIN_YELLOW},
    "FI": {"#003580": FINLAND_BLUE},
    "HM": {"#00008b": AUSTRALIA_BLUE, "#ff0000": AUSTRALIA_RED},
    "IS": {"#003897": ICELAND_BLUE, "#d72828": ICELAND_RED},
    "KR": {"#c60c30": KOREA_RED, "#003478": KOREA_BLUE},
    "PA": {"#005293": PANAMA_BLUE, "#d21034": PANAMA_RED},
    "SA": {"#006c35": SAUDI_GREEN},
    "UN": {"#4b92db": UN_BLUE},
}

# Regions whose flag in the checkout is withdrawn from official use and contested, which this package doesn't ship: the
# file of the region whose flag they fly officially is read in its place, with its crop. Martinique: region-flags'
# svg/MQ.svg is the 1766 snake flag, and France's tricolour is flown. Flying another's flag officially is not the reason
# on its own: Guadeloupe, Saint-Pierre and Miquelon and Mayotte fly only the tricolour officially too, and keep
# region-flags' local flags (KEPT).
FLOWN = {"MQ": "FR"}

# The owner's decisions on flags whose currency is questioned, each noted in data/flags.json (and the README's flags
# section). Every other flag is the checkout's, DRAWN's or RECOLOUR's without a note of this kind.
DECISIONS = {
    "AF": "Kept as its source drawing has it: the Islamic Republic of Afghanistan's flag, the one flown at the United Nations. "
          "The de facto authorities have flown a white flag with the Shahada in black since August 2021.",
    "BZ": "Kept as its source drawing has it, with the 1981 arms and colours. The 2019 standardisation (not law) changed the "
          "colours, the arms' drawing and the ratio; its arms can't be drawn from words, and its colours on the 1981 "
          "arms would be neither flag.",
    "DG": "Kept as its source drawing has it: the British Indian Ocean Territory's flag, the administering power's while the "
          "UK-Mauritius treaty of 2025 on the Chagos Archipelago is not in force. Since 2025 the flag carries the Tudor "
          "Crown; the source drawing has St Edward's.",
    "HN": "Kept as its source drawing has it, with its blue (#0073cf). The shade is contested: the law (Decree 29 of 1949) says "
          "turquoise blue with no code, and governments have flown turquoise (2022 to 2026) and navy (since January "
          "2026).",
    "IO": "Kept as its source drawing has it: the British Indian Ocean Territory's flag, the administering power's while the "
          "UK-Mauritius treaty of 2025 on the Chagos Archipelago is not in force. Since 2025 the flag carries the Tudor "
          "Crown; the source drawing has St Edward's.",
    "MQ": "The source drawing svg/MQ.svg is the 1766 snake flag, withdrawn from official use and contested: not "
          "shipped. In its place, France's tricolour (svg/FR.svg), which Martinique flies officially. The "
          "Assembly of Martinique adopted a red, green and black flag on 2 February 2023 to represent Martinique "
          "beside it; it is not drawn here.",
    "TF": "Kept as its source drawing has it: France's tricolour, the national flag. The administration's own flag (decree "
          "2007-18, with its T.A.A.F. monogram) is not drawn.",
    "VA": "Kept as its source drawing has it: the 2023 law that reissued the flag changes nothing visible at this size.",
}


# Flags kept as region-flags has them where another flag also stands for the place, or the choice is disputed: noted in
# data/flags.json (and the README's flags section), so an app knows what it shows. French overseas places have
# region-flags' flag for each: a local flag for French Guiana, Guadeloupe, Mayotte, Saint-Pierre and Miquelon and
# Wallis and Futuna, French Polynesia's own, New Caledonia's Kanak flag, France's tricolour for Saint-Barthélemy,
# Saint-Martin, Réunion and the French Southern Territories; only Martinique's is replaced (FLOWN, DECISIONS).
KEPT = {
    "EH": "Kept as its source drawing has it: the flag of the Sahrawi Arab Democratic Republic, which claims Western Sahara. "
          "The territory's status is disputed: Morocco controls most of it, which is why its record here has "
          "Morocco's calling code and currency.",
    "GF": "Kept as its source drawing has it: French Guiana's local flag, flown there though France's tricolour is its only "
          "official flag, as in Guadeloupe and Mayotte. Martinique's is the one source drawing "
          "replaced here, by the tricolour, because it is withdrawn from official use and contested (see MQ).",
    "GP": "Kept as its source drawing has it: Guadeloupe's local flag, flown there though France's tricolour is its only "
          "official flag, as in French Guiana and Mayotte. Martinique's is the one source drawing "
          "replaced here, by the tricolour, because it is withdrawn from official use and contested (see MQ).",
    "NC": "Kept as its source drawing has it: the Kanak flag, which New Caledonia flies beside France's tricolour. The "
          "tricolour is not drawn for NC.",
    "YT": "Kept as its source drawing has it: Mayotte's local flag, flown there though France's tricolour is its only "
          "official flag, as in French Guiana and Guadeloupe. The name MAYOTTE across its top reaches past the circle "
          "at both ends; the arms are whole in it.",
}


def star(cx, cy, r, turn=-90.0):
    """A five-pointed star's path data: centre, circumscribed radius, first point's angle in degrees (up by default)."""
    inner = r * math.cos(math.radians(72)) / math.cos(math.radians(36))
    points = []
    for k in range(10):
        a = math.radians(turn + 36 * k)
        d = r if k % 2 == 0 else inner
        points.append(f"{cx + d * math.cos(a):.3f},{cy + d * math.sin(a):.3f}")
    return "M" + "L".join(points) + "Z"


def syria():
    """Syria's flag since 2025 (the independence flag), as SVG: 2:3, three equal bands, green, white and black, with
    three red five-pointed stars on the white one. Ratio, bands and colours are the 2025 Constitutional Declaration's
    (art. 6) with the colours of Wikipedia's and Commons' tables; no construction sheet gives the stars in words, so
    each is the 1980 flag's star (circumscribed radius 13/120 of the height), point up on the white band's midline, at a
    quarter, half and three quarters of the length (as Flags of the World measured the 1961 flag's)."""
    w, h = 900, 600
    green, white, black, red = "#007a3d", "#ffffff", "#000000", "#ce1126"
    big = h * 13 / 120
    stars = "".join(star(cx, h / 2, big) for cx in (w / 4, w / 2, w * 3 / 4))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
            f'<rect width="{w}" height="{h}" fill="{black}"/>'
            f'<rect width="{w}" height="{h * 2 / 3}" fill="{white}"/>'
            f'<rect width="{w}" height="{h / 3}" fill="{green}"/>'
            f'<path d="{stars}" fill="{red}"/></svg>')


def kyrgyzstan():
    """Kyrgyzstan's flag since 2023 (the law of 22 December 2023), as SVG: 3:5, red, a golden sun at the centre with
    forty evenly spaced straight rays, and in the sun a red tunduk of two sets of four crossing rods. Ratio, rays, rods
    and the proportions kept from the 1992 law (the rayed disc 3/5 of the height, the sun 3/5 of it, the tunduk half of
    it) are the laws'; the colours are the 2024 state standard's (RGB 255-0-0 and 255-255-0). No construction sheet of
    the 2023 flag gives the rest in words, so it keeps the 1992 sheet's (as Flags of the World reads it: the tunduk's
    golden disc 1/100 of the height above the sun's centre) and the public domain drawing of the 1992 flag: each ray a
    triangle on its fortieth of the sun's edge, and the rods bands on circles centred 18/150 of the height below the
    sun's centre, spanning what the 1992 flag's three span, a band to a gap as 3 to 2."""
    w, h = 250, 150
    red, gold = "#ff0000", "#ffff00"
    cx, cy = w / 2, h / 2
    sun, rays = h * 9 / 50, h * 3 / 10  # the sun's radius (27) and the rays' tips' (45)
    tunduk = rays / 2  # the tunduk's radius (22.5), its disc 1.5 above the sun's centre
    ty = cy - h / 100
    pts = []
    for k in range(40):
        a = math.radians(-90 + 9 * k)
        for r, da in ((sun, -4.5), (rays, 0), (sun, 4.5)):
            pts.append((cx + r * math.cos(a + math.radians(da)), cy + r * math.sin(a + math.radians(da))))
    ray_d = "".join("M" + "L".join(f"{x:.3f},{y:.3f}" for x, y in pts[i:i + 3]) + "Z" for i in range(0, len(pts), 3))
    # The rods, relative to the sun's centre: their edges at their tops and where they meet the line 18 below it.
    line = h * 18 / 150
    span_top, span_side = (-19.755, -13.82), (-23.055, -9.32)

    def edges(lo, hi):
        gap = (hi - lo) / 9  # four bands and three gaps, a band 1.5 gaps
        return [(lo + i * 2.5 * gap, lo + i * 2.5 * gap + 1.5 * gap) for i in range(4)]

    def rod(outer, inner, sign):
        """A rod: three quarters of the band between two circles, each (its centre's x, its radius), the right-hand
        set's (sign 1) or its mirror (-1); the quarter left out lies outside the tunduk."""
        (oc, orad), (ic, irad) = outer, inner
        x = lambda v: f"{cx + sign * v:.3f}"
        y = lambda v: f"{cy + v:.3f}"
        sweep, back = ("1", "0") if sign == 1 else ("0", "1")
        return (f"M{x(oc)},{y(line + orad)}A{orad:.3f},{orad:.3f} 0 1 {sweep} {x(oc + orad)},{y(line)}"
                f"L{x(ic + irad)},{y(line)}A{irad:.3f},{irad:.3f} 0 1 {back} {x(ic)},{y(line + irad)}Z")

    rods = []
    for sign in (1, -1):
        for (to, ti), (so, si) in zip(edges(*span_top), edges(*span_side)):
            # A circle through the line at `side` whose top is at `top`: its radius line - top, its centre side + it.
            rods.append(rod((so + line - to, line - to), (si + line - ti, line - ti), sign))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w * 4}" height="{h * 4}" viewBox="0 0 {w} {h}">'
            f'<clipPath id="t"><circle cx="{cx}" cy="{ty}" r="{tunduk}"/></clipPath>'
            f'<rect width="{w}" height="{h}" fill="{red}"/>'
            f'<path d="{ray_d}" fill="{gold}"/>'
            f'<circle cx="{cx}" cy="{ty}" r="{tunduk}" fill="{gold}"/>'
            f'<g clip-path="url(#t)" fill="{red}">' + "".join(f'<path d="{d}"/>' for d in rods) + '</g></svg>')


def mauritania():
    """Mauritania's flag since 2017 (decree 2017-467), as SVG: 2:3, green between two red bands each a fifth of the
    height, with a golden crescent, horns up, and a golden five-pointed star between its horns. Ratio, bands and the
    emblem's frame (centred, a tenth of the height from each band, the crescent as wide as half the length) are the
    decree's and its guide's in words; the colours are the government's (Wikipedia's table: #00a95c, #d01c1f,
    #ffd700). The crescent and star follow Flags of the World's reading of the construction sheet (Heimer, 2020): on a
    150 x 100 flag the crescent is the ellipse 37.5 x 36.5 (semi-axes) centred 3.5 below the star's top less the
    ellipse 38 x 31.4 centred 5.1 above it, and the star's circumscribed circle, 20.85 across, touches the emblem's
    top."""
    w, h = 150, 100
    green, red, gold = "#00a95c", "#d01c1f", "#ffd700"
    top = h / 5 + h / 10  # the emblem's top: the star's
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 {w} {h}">'
            f'<rect width="{w}" height="{h}" fill="{green}"/>'
            f'<ellipse cx="{w / 2}" cy="{top + 3.5}" rx="37.5" ry="36.5" fill="{gold}"/>'
            f'<ellipse cx="{w / 2}" cy="{top + 3.5 - 5.1:.1f}" rx="38" ry="31.4" fill="{green}"/>'
            f'<path d="{star(w / 2, top + 20.85 / 2, 20.85 / 2)}" fill="{gold}"/>'
            f'<rect width="{w}" height="{h / 5}" fill="{red}"/>'
            f'<rect y="{h * 4 / 5}" width="{w}" height="{h / 5}" fill="{red}"/></svg>')


def north_korea():
    """North Korea's flag since 2026 (the constitution of March 2026, art. 166), as SVG: 1:1.65 where it was 1:2, blue,
    white, red, white and blue bands, and a red five-pointed star in a white disc on the red band, toward the hoist.
    Only the ratio changed in words; the rest is the 1992 rules' as Wikipedia reads them (bands 6:1:22:1:6 of the
    height, the disc 4/9 of the height across, centred at half the height and a third of the length) with Flags of the
    World's colours (#024fa2, #ed1c27), and the star, which no text sizes, the public domain drawing's (its circumscribed
    radius 31/32 of the disc's)."""
    h = 600
    w = h * 1.65
    blue, red, white = "#024fa2", "#ed1c27", "#ffffff"
    band = h / 36
    r = h * 2 / 9
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:g}" height="{h}" viewBox="0 0 {w:g} {h}">'
            f'<rect width="{w:g}" height="{h}" fill="{blue}"/>'
            f'<rect y="{band * 6:.3f}" width="{w:g}" height="{band * 24:.3f}" fill="{white}"/>'
            f'<rect y="{band * 7:.3f}" width="{w:g}" height="{band * 22:.3f}" fill="{red}"/>'
            f'<circle cx="{w / 3:g}" cy="{h / 2:g}" r="{r:.3f}" fill="{white}"/>'
            f'<path d="{star(w / 3, h / 2, r * 31 / 32)}" fill="{red}"/></svg>')


def south_sudan():
    """South Sudan's flag since 2023 (the Media Authority's standard of 25 August 2023), as SVG: 1:2, black, white,
    red, white and green bands, a light blue triangle at the hoist and a yellow five-pointed star in it, point up. The
    2023 standard changed the triangle's blue, dark until then, and set the star upright, where it pointed at the hoist;
    the bands (6:1:6:1:6 of the height), the equilateral triangle on the hoist and the star (at the triangle's centroid,
    its circumscribed radius 4/25 of the height) keep the measures of the flag before it, which it didn't change. No
    law gives the colours as codes: they are the table of Commons' current file, as Wikipedia and Flags of the World
    give it (https://en.wikipedia.org/wiki/Flag_of_South_Sudan, https://www.crwflags.com/fotw/flags/ss.html)."""
    h = 600
    w = 2 * h
    black, white, red, green = "#000000", "#ffffff", "#e22028", "#00914c"
    blue, yellow = "#00b6f2", "#ffe51a"
    band = h / 20
    apex = h * math.sqrt(3) / 2
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
            f'<rect width="{w}" height="{h}" fill="{white}"/>'
            f'<rect width="{w}" height="{band * 6:g}" fill="{black}"/>'
            f'<rect y="{band * 7:g}" width="{w}" height="{band * 6:g}" fill="{red}"/>'
            f'<rect y="{band * 14:g}" width="{w}" height="{band * 6:g}" fill="{green}"/>'
            f'<path d="M0,0L{apex:.3f},{h / 2:g}L0,{h}Z" fill="{blue}"/>'
            f'<path d="{star(apex / 3, h / 2, h * 4 / 25)}" fill="{yellow}"/></svg>')


# Flags drawn here instead of read from the checkout, where its flag is out of date: code -> the flag as SVG.
DRAWN = {"KG": kyrgyzstan, "KP": north_korea, "MR": mauritania, "SS": south_sudan, "SY": syria}

SIZE = 512
NS = "{http://www.w3.org/2000/svg}"
HREF = ("{http://www.w3.org/1999/xlink}href", "href")


class Unsupported(Exception):
    pass


# Affine matrices (a, b, c, d, e, f), as SVG's: x' = a x + c y + e, y' = b x + d y + f.
IDENTITY = (1.0, 0.0, 0.0, 1.0, 0.0, 0.0)


def mul(m, n):
    """m after n."""
    a, b, c, d, e, f = m
    A, B, C, D, E, F = n
    return (a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f)


def apply(m, x, y):
    return m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]


def scale_of(m):
    return math.sqrt(abs(m[0] * m[3] - m[1] * m[2]))


def anisotropy(m):
    """The ratio of the matrix's largest stretch to its smallest (1 for a similarity)."""
    a, b, c, d = m[:4]
    p = (a * a + b * b + c * c + d * d) / 2
    q = math.sqrt(max(p * p - (a * d - b * c) ** 2, 0))
    lo = math.sqrt(max(p - q, 0))
    return math.sqrt(p + q) / lo if lo else float("inf")


NUMBER = r"[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?"
NUMBER_RE = re.compile(NUMBER)
UNITS = {"px": 1.0, "pt": 4 / 3, "pc": 16.0, "mm": 96 / 25.4, "cm": 96 / 2.54, "in": 96.0}


def numbers(s):
    return [float(t) for t in NUMBER_RE.findall(s or "")]


def length(v, ref=None):
    v = v.strip()
    if v.endswith("%"):
        if ref is None:
            raise Unsupported(f"percentage {v}")
        return float(v[:-1]) / 100 * ref
    m = re.fullmatch(r"(" + NUMBER + r")\s*(px|pt|pc|mm|cm|in)?", v)
    if not m:
        raise Unsupported(f"length {v!r}")
    return float(m.group(1)) * UNITS[m.group(2) or "px"]


def transform(s):
    m = IDENTITY
    for name, args in re.findall(r"(\w+)\s*\(([^)]*)\)", s or ""):
        v = numbers(args)
        if name == "matrix":
            t = tuple(v)
        elif name == "translate":
            t = (1, 0, 0, 1, v[0], v[1] if len(v) > 1 else 0)
        elif name == "scale":
            t = (v[0], 0, 0, v[1] if len(v) > 1 else v[0], 0, 0)
        elif name == "rotate":
            r = math.radians(v[0])
            t = (math.cos(r), math.sin(r), -math.sin(r), math.cos(r), 0, 0)
            if len(v) == 3:
                t = mul((1, 0, 0, 1, v[1], v[2]), mul(t, (1, 0, 0, 1, -v[1], -v[2])))
        elif name == "skewX":
            t = (1, 0, math.tan(math.radians(v[0])), 1, 0, 0)
        elif name == "skewY":
            t = (1, math.tan(math.radians(v[0])), 0, 1, 0, 0)
        else:
            raise Unsupported(f"transform {name}")
        m = mul(m, t)
    return m


# Paths: lists of ("M", x, y), ("L", x, y), ("C", x1, y1, x2, y2, x, y), ("Q", x1, y1, x, y), ("Z",), absolute; arcs
# become cubics, so any affine transform maps a path exactly.
class Scanner:
    def __init__(self, s):
        self.s, self.i = s, 0

    def skip(self):
        while self.i < len(self.s) and self.s[self.i] in " \t\r\n,":
            self.i += 1

    def done(self):
        self.skip()
        return self.i >= len(self.s)

    def command(self):
        self.skip()
        if self.i < len(self.s) and self.s[self.i].isalpha():
            self.i += 1
            return self.s[self.i - 1]
        return None

    def number(self):
        self.skip()
        m = NUMBER_RE.match(self.s, self.i)
        if not m:
            raise Unsupported(f"path data at {self.s[self.i:self.i + 20]!r}")
        self.i = m.end()
        return float(m.group(0))

    def flag(self):
        self.skip()
        c = self.s[self.i: self.i + 1]
        if c not in ("0", "1"):
            raise Unsupported("arc flag")
        self.i += 1
        return c == "1"


def arc(x1, y1, rx, ry, phi, large, sweep, x2, y2):
    """An elliptical arc as cubics (SVG 1.1, appendix F.6)."""
    if (x1, y1) == (x2, y2):
        return []
    rx, ry = abs(rx), abs(ry)
    if rx == 0 or ry == 0:
        return [("L", x2, y2)]
    cp, sp = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    dx, dy = (x1 - x2) / 2, (y1 - y2) / 2
    x1p, y1p = cp * dx + sp * dy, -sp * dx + cp * dy
    lam = (x1p / rx) ** 2 + (y1p / ry) ** 2
    if lam > 1:
        rx, ry = rx * math.sqrt(lam), ry * math.sqrt(lam)
    num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
    den = rx * rx * y1p * y1p + ry * ry * x1p * x1p
    k = math.sqrt(max(num / den, 0)) * (-1 if large == sweep else 1)
    cxp, cyp = k * rx * y1p / ry, -k * ry * x1p / rx
    cx, cy = cp * cxp - sp * cyp + (x1 + x2) / 2, sp * cxp + cp * cyp + (y1 + y2) / 2

    def angle(ux, uy, vx, vy):
        return math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)

    t = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
    dt = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
    if not sweep and dt > 0:
        dt -= 2 * math.pi
    elif sweep and dt < 0:
        dt += 2 * math.pi
    n = max(1, int(math.ceil(abs(dt) / (math.pi / 2) - 1e-9)))
    step = dt / n
    kappa = 4 / 3 * math.tan(step / 4)

    def point(t):
        ex, ey = rx * math.cos(t), ry * math.sin(t)
        return cp * ex - sp * ey + cx, sp * ex + cp * ey + cy

    def tangent(t):
        ex, ey = -rx * math.sin(t), ry * math.cos(t)
        return cp * ex - sp * ey, sp * ex + cp * ey

    out = []
    for i in range(n):
        p0, p3 = point(t), point(t + step)
        d0, d3 = tangent(t), tangent(t + step)
        if i == n - 1:
            p3 = (x2, y2)
        out.append(("C", p0[0] + kappa * d0[0], p0[1] + kappa * d0[1], p3[0] - kappa * d3[0], p3[1] - kappa * d3[1],
                    p3[0], p3[1]))
        t += step
    return out


def parse_path(d):
    s = Scanner(d)
    out = []
    x = y = sx = sy = 0.0
    last_c = last_q = None
    cmd = None
    while not s.done():
        c = s.command()
        if c is None:
            if cmd is None:
                raise Unsupported("path data without a command")
            c = cmd
        if c in "Zz":
            out.append(("Z",))
            x, y = sx, sy
            cmd = None
            last_c = last_q = None
            continue
        rel = c.islower()
        C = c.upper()
        ox, oy = (x, y) if rel else (0.0, 0.0)
        if C == "M":
            x, y = s.number() + ox, s.number() + oy
            sx, sy = x, y
            out.append(("M", x, y))
            cmd = "l" if rel else "L"
            last_c = last_q = None
            continue
        if C == "L":
            x, y = s.number() + ox, s.number() + oy
            out.append(("L", x, y))
            last_c = last_q = None
        elif C == "H":
            x = s.number() + ox
            out.append(("L", x, y))
            last_c = last_q = None
        elif C == "V":
            y = s.number() + oy
            out.append(("L", x, y))
            last_c = last_q = None
        elif C == "C":
            x1, y1, x2, y2 = s.number() + ox, s.number() + oy, s.number() + ox, s.number() + oy
            x, y = s.number() + ox, s.number() + oy
            out.append(("C", x1, y1, x2, y2, x, y))
            last_c, last_q = (x2, y2), None
        elif C == "S":
            x1, y1 = (2 * x - last_c[0], 2 * y - last_c[1]) if last_c else (x, y)
            x2, y2 = s.number() + ox, s.number() + oy
            x, y = s.number() + ox, s.number() + oy
            out.append(("C", x1, y1, x2, y2, x, y))
            last_c, last_q = (x2, y2), None
        elif C == "Q":
            x1, y1 = s.number() + ox, s.number() + oy
            x, y = s.number() + ox, s.number() + oy
            out.append(("Q", x1, y1, x, y))
            last_c, last_q = None, (x1, y1)
        elif C == "T":
            x1, y1 = (2 * x - last_q[0], 2 * y - last_q[1]) if last_q else (x, y)
            x, y = s.number() + ox, s.number() + oy
            out.append(("Q", x1, y1, x, y))
            last_c, last_q = None, (x1, y1)
        elif C == "A":
            rx, ry, phi = s.number(), s.number(), s.number()
            large, sweep = s.flag(), s.flag()
            nx, ny = s.number() + ox, s.number() + oy
            out += arc(x, y, rx, ry, phi, large, sweep, nx, ny)
            x, y = nx, ny
            last_c = last_q = None
        else:
            raise Unsupported(f"path command {c}")
        cmd = c
    return out


def ellipse_path(cx, cy, rx, ry):
    k = 0.5522847498307936
    return [("M", cx + rx, cy),
            ("C", cx + rx, cy + k * ry, cx + k * rx, cy + ry, cx, cy + ry),
            ("C", cx - k * rx, cy + ry, cx - rx, cy + k * ry, cx - rx, cy),
            ("C", cx - rx, cy - k * ry, cx - k * rx, cy - ry, cx, cy - ry),
            ("C", cx + k * rx, cy - ry, cx + rx, cy - k * ry, cx + rx, cy),
            ("Z",)]


def rect_path(x, y, w, h, rx, ry):
    if w <= 0 or h <= 0:
        return []
    if rx <= 0 or ry <= 0:
        return [("M", x, y), ("L", x + w, y), ("L", x + w, y + h), ("L", x, y + h), ("Z",)]
    rx, ry = min(rx, w / 2), min(ry, h / 2)
    out = [("M", x + rx, y), ("L", x + w - rx, y)]
    out += arc(x + w - rx, y, rx, ry, 0, False, True, x + w, y + ry)
    out.append(("L", x + w, y + h - ry))
    out += arc(x + w, y + h - ry, rx, ry, 0, False, True, x + w - rx, y + h)
    out.append(("L", x + rx, y + h))
    out += arc(x + rx, y + h, rx, ry, 0, False, True, x, y + h - ry)
    out.append(("L", x, y + ry))
    out += arc(x, y + ry, rx, ry, 0, False, True, x + rx, y)
    out.append(("Z",))
    return out


def closed(path):
    """The path with every subpath closed, as a clip or a fill reads it anyway."""
    out = []
    for seg in path:
        if seg[0] == "M" and out and out[-1][0] != "Z":
            out.append(("Z",))
        out.append(seg)
    if out and out[-1][0] != "Z":
        out.append(("Z",))
    return out


def move(path, m):
    out = []
    for seg in path:
        if seg[0] == "Z":
            out.append(seg)
            continue
        pts = []
        for i in range(1, len(seg), 2):
            pts += apply(m, seg[i], seg[i + 1])
        out.append((seg[0], *pts))
    return out


def bounds(path, curves=False):
    """The path's box: from its points and control points, or, with curves, from points along its curves."""
    xs, ys = [], []
    px = py = 0.0
    for seg in path:
        if seg[0] == "Z":
            continue
        if curves and seg[0] in "CQ":
            p = (px, py) + seg[1:]
            for i in range(1, 17):
                t, u = i / 16, 1 - i / 16
                if seg[0] == "C":
                    xs.append(u ** 3 * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t ** 3 * p[6])
                    ys.append(u ** 3 * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t ** 3 * p[7])
                else:
                    xs.append(u * u * p[0] + 2 * u * t * p[2] + t * t * p[4])
                    ys.append(u * u * p[1] + 2 * u * t * p[3] + t * t * p[5])
        else:
            xs += seg[1::2]
            ys += seg[2::2]
        px, py = seg[-2], seg[-1]
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None


# Style.
INHERITED = {"fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-linejoin",
             "stroke-linecap", "stroke-miterlimit", "stroke-dasharray", "clip-rule", "visibility", "color"}
OWN = {"opacity", "clip-path", "display", "mask", "filter", "stop-color", "stop-opacity", "marker", "marker-start",
       "marker-mid", "marker-end", "vector-effect"}
MARKERS = ("marker", "marker-start", "marker-mid", "marker-end")
IGNORED = {"overflow", "enable-background", "shape-rendering", "font-size", "font-family", "font-weight",
           "stroke-dashoffset", "color-interpolation", "color-interpolation-filters", "image-rendering", "text-rendering",
           "isolation", "mix-blend-mode", "solid-color", "solid-opacity", "paint-order"}
COLORS = {"black": (0, 0, 0), "white": (255, 255, 255), "red": (255, 0, 0), "green": (0, 128, 0), "blue": (0, 0, 255),
          "yellow": (255, 255, 0), "gold": (255, 215, 0), "orange": (255, 165, 0), "navy": (0, 0, 128),
          "gray": (128, 128, 128), "grey": (128, 128, 128), "silver": (192, 192, 192), "maroon": (128, 0, 0),
          "lime": (0, 255, 0), "aqua": (0, 255, 255), "cyan": (0, 255, 255), "fuchsia": (255, 0, 255),
          "magenta": (255, 0, 255), "purple": (128, 0, 128), "teal": (0, 128, 128), "olive": (128, 128, 0)}


def own_props(el):
    p = {}
    for k in INHERITED | OWN | IGNORED:
        if el.get(k) is not None:
            p[k] = el.get(k).strip()
    for decl in (el.get("style") or "").split(";"):
        if ":" in decl:
            k, v = (t.strip() for t in decl.split(":", 1))
            if k in INHERITED | OWN | IGNORED:
                p[k] = v
            elif k:
                raise Unsupported(f"style {k}")
    for k in ("mask", "filter", "stroke-dasharray", "vector-effect") + MARKERS:
        if p.get(k, "none") != "none":
            raise Unsupported(k)
    return p


def color(v, current=(0, 0, 0)):
    """An RGB triple, or None for a value that isn't a colour."""
    v = v.strip()
    if v == "currentColor":
        return current
    m = re.fullmatch(r"#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})", v)
    if m:
        h = m.group(1)
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    m = re.fullmatch(r"rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)", v)
    if m:
        return tuple(int(t) for t in m.groups())
    return COLORS.get(v.lower())


class Op:
    """One shape: its path in the square, its fill and stroke, the clips over it (outermost first)."""

    def __init__(self, path, props, clips):
        self.path, self.clips = path, clips
        self.fill = self.stroke = None
        self.fill_alpha = self.stroke_alpha = 1.0
        self.width = 0.0
        self.rule = props.get("fill-rule", "nonzero")
        self.join = props.get("stroke-linejoin", "miter")
        self.cap = props.get("stroke-linecap", "butt")
        self.miter = float(props.get("stroke-miterlimit", "4"))

    def box(self):
        b = bounds(self.path)
        if b is None:
            return None
        pad = self.width * max(self.miter, 1) / 2 if self.stroke else 0
        x0, y0, x1, y1 = b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad
        for c in self.clips:
            cb = bounds(c.path)
            if cb is None:
                return None
            x0, y0, x1, y1 = max(x0, cb[0]), max(y0, cb[1]), min(x1, cb[2]), min(y1, cb[3])
        return (x0, y0, x1, y1) if x0 <= x1 and y0 <= y1 else None


class Clip:
    def __init__(self, n, path):
        self.n, self.path = n, path


class Flag:
    """One region-flags SVG, flattened into paths in its square's 512 x 512 viewBox."""

    SHAPES = {"path", "rect", "circle", "ellipse", "polygon", "polyline", "line"}
    SKIP = {"defs", "title", "desc", "metadata", "clipPath", "linearGradient", "radialGradient", "comment", "style",
            "symbol"}

    def __init__(self, path, mode="center", ground=None, text=False, recolour=None):
        self.root = ET.parse(path).getroot()
        self.text = text  # whether to leave out <text> (TEXT) rather than stop
        # Colours to replace (RECOLOUR), as RGB, and those the flag was found to use.
        self.recolour = {color(old): color(new) for old, new in (recolour or {}).items()}
        self.recoloured = set()
        if self.root.tag != NS + "svg":
            raise Unsupported("not an SVG")
        self.ids = {el.get("id"): el for el in self.root.iter() if el.get("id")}
        self.width, self.height, frame = self.frame()
        s = min(self.width, self.height)
        x0 = {"center": (self.width - s) / 2, "hoist": 0, "fly": self.width - s}[mode]
        y0 = (self.height - s) / 2
        out = mul((SIZE / s, 0, 0, SIZE / s, -x0 * SIZE / s, -y0 * SIZE / s), frame)
        self.ops, self.clips, self.warnings = [], {}, []
        if ground:
            op = Op(rect_path(0, 0, SIZE, SIZE, 0, 0), {}, ())
            op.fill = ("color", color(ground))
            self.ops.append(op)
        self.walk(self.root, out, {}, 1.0, (), frozenset(), root=True)

    def frame(self):
        """The flag's size in its own pixels, and its user space into them (viewBox and preserveAspectRatio)."""
        r = self.root
        vb = numbers(r.get("viewBox")) if r.get("viewBox") else None
        w = length(r.get("width")) if r.get("width") else vb[2]
        h = length(r.get("height")) if r.get("height") else vb[3]
        self.view = (vb[2], vb[3]) if vb else (w, h)
        return w, h, fit(vb, r.get("preserveAspectRatio"), w, h)

    def viewport(self, el, p, m, clips):
        """A nested <svg>: its user space, its viewport (for percentages inside it) and the clips over it, the
        viewport's own unless its overflow shows what is outside."""
        x, y = self.attr(el, "x", "x"), self.attr(el, "y", "y")
        w, h = self.length(el.get("width", "100%"), "x"), self.length(el.get("height", "100%"), "y")
        vb = numbers(el.get("viewBox")) if el.get("viewBox") else None
        inner = mul(m, mul((1, 0, 0, 1, x, y), fit(vb, el.get("preserveAspectRatio"), w, h)))
        if p.get("overflow", "hidden") not in ("visible", "auto"):
            key = ("<svg>", id(el), tuple(round(v, 6) for v in m))
            if key not in self.clips:
                self.clips[key] = Clip(len(self.clips), closed(move(rect_path(x, y, w, h, 0, 0), m)))
            clips = clips + (self.clips[key],)
        return inner, (vb[2], vb[3]) if vb else (w, h), clips

    def ref(self, el):
        for k in HREF:
            v = el.get(k)
            if v:
                if not v.startswith("#") or v[1:] not in self.ids:
                    raise Unsupported(f"reference {v}")
                return self.ids[v[1:]]
        return None

    def length(self, v, axis):
        """A length in user units; a percentage of the viewport's width, height or diagonal."""
        vw, vh = self.view
        ref = vw if axis == "x" else vh if axis == "y" else math.sqrt((vw * vw + vh * vh) / 2)
        return length(v, ref)

    def attr(self, el, name, axis, default=0.0):
        v = el.get(name)
        return default if v is None else self.length(v, axis)

    def geometry(self, el):
        tag = el.tag[len(NS):]
        a = self.attr
        if tag == "path":
            return parse_path(el.get("d", ""))
        if tag == "rect":
            rx = a(el, "rx", "x") if el.get("rx") is not None else None
            ry = a(el, "ry", "y") if el.get("ry") is not None else None
            rx, ry = (rx if rx is not None else ry or 0), (ry if ry is not None else rx or 0)
            return rect_path(a(el, "x", "x"), a(el, "y", "y"), a(el, "width", "x"), a(el, "height", "y"), rx, ry)
        if tag == "circle":
            r = a(el, "r", "xy")
            return ellipse_path(a(el, "cx", "x"), a(el, "cy", "y"), r, r) if r > 0 else []
        if tag == "ellipse":
            rx, ry = a(el, "rx", "x"), a(el, "ry", "y")
            return ellipse_path(a(el, "cx", "x"), a(el, "cy", "y"), rx, ry) if rx > 0 and ry > 0 else []
        if tag in ("polygon", "polyline"):
            v = numbers(el.get("points"))
            pts = list(zip(v[0::2], v[1::2]))
            if not pts:
                return []
            out = [("M", *pts[0])] + [("L", *p) for p in pts[1:]]
            return out + [("Z",)] if tag == "polygon" else out
        if tag == "line":
            return [("M", a(el, "x1", "x"), a(el, "y1", "y")), ("L", a(el, "x2", "x"), a(el, "y2", "y"))]
        raise Unsupported(f"<{tag}>")

    def walk(self, el, m, inherited, opacity, clips, using, root=False):
        if not el.tag.startswith(NS):  # Inkscape's and others' own elements
            return
        tag = el.tag[len(NS):]
        if tag in self.SKIP or tag == "text" and self.text:
            return
        p = own_props(el)
        if p.get("display") == "none":
            return
        if not root:
            m = mul(m, transform(el.get("transform")))
        if tag == "use":
            m = mul(m, (1, 0, 0, 1, self.attr(el, "x", "x"), self.attr(el, "y", "y")))
        props = dict(inherited)
        for k, v in p.items():
            if k in INHERITED and v != "inherit":
                if k in ("fill", "stroke") and v not in ("none", "currentColor") and not v.startswith("url(") \
                        and color(v) is None:
                    self.warnings.append(f"{k} {v!r} isn't a colour: ignored, as browsers do")
                    continue
                props[k] = v
        opacity *= float(p.get("opacity", "1"))
        if opacity <= 0:
            return
        if p.get("clip-path", "none") != "none":
            clips = clips + (self.clip(p["clip-path"], m),)
        if tag in ("svg", "g", "a", "switch"):
            view = self.view
            if tag == "svg" and not root:
                m, self.view, clips = self.viewport(el, p, m, clips)
            for child in el:
                self.walk(child, m, props, opacity, clips, using)
            self.view = view
        elif tag == "use":
            target = self.ref(el)
            if id(target) in using:
                raise Unsupported("a <use> loop")
            self.walk(target, m, props, opacity, clips, using | {id(target)})
        elif tag in self.SHAPES:
            if props.get("visibility", "visible") not in ("hidden", "collapse"):
                self.shape(el, m, props, opacity, clips)
        else:
            raise Unsupported(f"<{tag}>")

    def paint(self, value, props, local_path, m):
        value = (value or "").strip()
        if value in ("", "none"):
            return None
        if value.startswith("url("):
            target = re.match(r"url\(\s*#([^)\s]+)\s*\)", value).group(1)
            return self.gradient(self.ids[target], local_path, m)
        return ("color", self.tint(color(value, color(props.get("color", "black")) or (0, 0, 0))))

    def tint(self, rgb):
        """A colour, or the one that replaces it (RECOLOUR)."""
        if rgb in self.recolour:
            self.recoloured.add(rgb)
            return self.recolour[rgb]
        return rgb

    def shape(self, el, m, props, opacity, clips):
        local = self.geometry(el)
        if not local:
            return
        op = Op(move(local, m), props, clips)
        op.fill = self.paint(props.get("fill", "black"), props, local, m)
        op.fill_alpha = opacity * float(props.get("fill-opacity", "1"))
        stroke = self.paint(props.get("stroke", "none"), props, local, m)
        width = length(props.get("stroke-width", "1")) if stroke else 0
        if stroke and width > 0:
            alpha = 1.0
            if stroke[0] != "color":
                # A hairline's gradient (at most 2 of the square's 512) can't be told from its mean; a wider one stops.
                if width * scale_of(m) > 2:
                    raise Unsupported("a gradient stroke")
                self.warnings.append("a gradient on a hairline stroke, drawn in its mean colour")
                stroke, alpha = mean(stroke[-1])
            if anisotropy(m) > 1.02:
                self.warnings.append(f"a stroke under a stretch of {anisotropy(m):.2f}, drawn at its mean width")
            op.stroke, op.width = stroke, width * scale_of(m)
            op.stroke_alpha = opacity * alpha * float(props.get("stroke-opacity", "1"))
        if op.fill_alpha <= 0:
            op.fill = None
        if op.stroke_alpha <= 0:
            op.stroke = None
        if op.fill or op.stroke:
            self.ops.append(op)

    def clip(self, value, m):
        target = re.match(r"url\(\s*#([^)\s]+)\s*\)", value).group(1)
        el = self.ids[target]
        if el.tag != NS + "clipPath":
            raise Unsupported("clip-path to a non-clipPath")
        if el.get("clipPathUnits", "userSpaceOnUse") != "userSpaceOnUse":
            raise Unsupported("clipPathUnits")
        if own_props(el).get("clip-path", "none") != "none":
            raise Unsupported("a clipped clipPath")
        m = mul(m, transform(el.get("transform")))
        path = []
        for child in el:
            if not child.tag.startswith(NS):
                continue
            tag = child.tag[len(NS):]
            if tag in ("title", "desc"):
                continue
            cm = mul(m, transform(child.get("transform")))
            p = own_props(child)
            if p.get("display") == "none" or p.get("visibility") == "hidden":
                continue
            # Every clip path is drawn non-zero, as Android's are: an even-odd rule, or clips within the clip, would differ.
            if p.get("clip-path", "none") != "none" or p.get("clip-rule", "nonzero") != "nonzero":
                raise Unsupported("a clip-rule or clip-path inside a clipPath")
            if tag == "use":
                cm = mul(cm, (1, 0, 0, 1, self.attr(child, "x", "x"), self.attr(child, "y", "y")))
                child = self.ref(child)
                cm = mul(cm, transform(child.get("transform")))
                tag = child.tag[len(NS):]
            if tag not in self.SHAPES:
                raise Unsupported(f"<{tag}> in a clipPath")
            path += move(self.geometry(child), cm)
        key = (target, tuple(round(v, 6) for v in m))
        if key not in self.clips:
            self.clips[key] = Clip(len(self.clips), closed(path))
        return self.clips[key]

    def gradient(self, el, local_path, m):
        chain = []
        g = el
        while g is not None and g not in chain:
            chain.append(g)
            g = self.ref(g)
        kind = el.tag[len(NS):]
        if kind not in ("linearGradient", "radialGradient"):
            raise Unsupported(f"paint server <{kind}>")

        def attr(name, default=None):
            for g in chain:
                if g.get(name) is not None and (name in ("gradientUnits", "gradientTransform", "spreadMethod")
                                                or g.tag == el.tag):
                    return g.get(name)
            return default

        stops = next(([s for s in g if s.tag == NS + "stop"] for g in chain if any(s.tag == NS + "stop" for s in g)), [])
        if not stops:
            raise Unsupported("a gradient without stops")
        if attr("spreadMethod", "pad") != "pad":
            raise Unsupported("spreadMethod")
        gt = transform(attr("gradientTransform"))
        if attr("gradientUnits", "objectBoundingBox") == "objectBoundingBox":
            b = bounds(local_path, curves=True)
            gt = mul((b[2] - b[0], 0, 0, b[3] - b[1], b[0], b[1]), gt)

            def coord(name, default, axis):
                v = attr(name, default).strip()
                return float(v[:-1]) / 100 if v.endswith("%") else float(v)
        else:
            def coord(name, default, axis):
                return self.length(attr(name, default), axis)
        full = mul(m, gt)
        items, last = [], 0.0
        for s in stops:
            sp = own_props(s)
            off = s.get("offset", "0").strip()
            off = float(off[:-1]) / 100 if off.endswith("%") else float(off)
            last = max(last, min(max(off, 0.0), 1.0))
            items.append((last, self.tint(color(sp.get("stop-color", "black")) or (0, 0, 0)),
                          float(sp.get("stop-opacity", "1"))))
        if kind == "linearGradient":
            x1, y1 = coord("x1", "0%", "x"), coord("y1", "0%", "y")
            x2, y2 = coord("x2", "100%", "x"), coord("y2", "0%", "y")
            q1 = apply(full, x1, y1)
            dx, dy = x2 - x1, y2 - y1
            dd = dx * dx + dy * dy
            if dd == 0:
                return ("color", items[-1][1])
            a, b, c, d = full[:4]
            det = a * d - b * c
            # The direction in the square that keeps the gradient's lines of equal colour where they were.
            gx, gy = (d * dx - b * dy) / det / dd, (-c * dx + a * dy) / det / dd
            gg = gx * gx + gy * gy
            return ("linear", q1, (q1[0] + gx / gg, q1[1] + gy / gg), items)
        cx, cy, r = coord("cx", "50%", "x"), coord("cy", "50%", "y"), coord("r", "50%", "xy")
        fx, fy = coord("fx", attr("cx", "50%"), "x"), coord("fy", attr("cy", "50%"), "y")
        if abs(fx - cx) > 1e-6 * max(r, 1) or abs(fy - cy) > 1e-6 * max(r, 1):
            self.warnings.append("a radial gradient's focus, drawn at its centre")
        if anisotropy(full) > 1.05:
            self.warnings.append(f"an elliptical gradient ({anisotropy(full):.2f}), drawn round")
        return ("radial", apply(full, cx, cy), r * scale_of(full), items)


def mean(stops):
    """A gradient's stops [(offset, rgb, alpha)] as one colour and alpha: their mean along the gradient."""
    rgb, alpha = [0.0, 0.0, 0.0], 0.0
    spans = [(0.0, stops[0][0], stops[0], stops[0])]
    spans += [(a[0], b[0], a, b) for a, b in zip(stops, stops[1:])]
    spans.append((stops[-1][0], 1.0, stops[-1], stops[-1]))
    for start, end, a, b in spans:
        for i in range(3):
            rgb[i] += (a[1][i] + b[1][i]) / 2 * (end - start)
        alpha += (a[2] + b[2]) / 2 * (end - start)
    return ("color", tuple(round(v) for v in rgb)), alpha


def fit(vb, par, w, h):
    """A viewBox's user space into a w x h viewport at the origin (preserveAspectRatio); none without a viewBox."""
    if not vb:
        return IDENTITY
    x, y, vw, vh = vb
    par = (par or "xMidYMid meet").split()
    if par[0] == "none":
        return (w / vw, 0, 0, h / vh, -x * w / vw, -y * h / vh)
    s = min(w / vw, h / vh) if (par[1:] or ["meet"])[0] == "meet" else max(w / vw, h / vh)
    fx = {"xMin": 0, "xMid": 0.5, "xMax": 1}[par[0][:4]]
    fy = {"YMin": 0, "YMid": 0.5, "YMax": 1}[par[0][4:]]
    return (s, 0, 0, s, (w - vw * s) * fx - x * s, (h - vh * s) * fy - y * s)


def num(x, places=2):
    s = ("%.*f" % (places, x)).rstrip("0").rstrip(".")
    if s.startswith("0."):
        s = s[1:]
    elif s.startswith("-0."):
        s = "-" + s[2:]
    return "0" if s in ("", "-0", "-") else s


# The files are written as small as they can be without moving a point: every coordinate is the same number, in the same
# digits, read by the same command, from the same point as it always was, so every renderer builds each path bit for bit
# as before. Nothing is clipped or left out of a path, not even what lies outside the square: a path's bounds decide how
# a renderer rasterizes it (a rectangle cut to the square's edge changed its stripes' antialiasing in a browser).


def tenths(v):
    """A coordinate to a tenth of the square (a hundredth of a point where an app draws flags largest), in tenths."""
    return int(round(round(v, 1) * 10))


def decimal(t):
    """A number of tenths in its shortest decimal: 1034 is 103.4, 5 is .5, -5 is -.5, 20 is 2."""
    whole, tenth = divmod(abs(t), 10)
    digits = str(whole) if not tenth else (str(whole) if whole else "") + "." + str(tenth)
    return "-" + digits if t < 0 else digits


def path_data(path):
    """The path as SVG path data: relative commands to a tenth, each from the rounded point before it (so no error
    builds up), each subpath from an absolute M, a line along an axis as h or v. As short as the grammar allows without
    changing a number: a command repeated is written once, and numbers are joined with no separator where a minus sign
    or a second dot starts the next (1.5.5 is 1.5 and .5)."""
    out, last, prev = [], None, ""
    cx = cy = sx = sy = 0
    for seg in path:
        pts = tuple(tenths(v) for v in seg[1:])
        if seg[0] == "Z":
            command, values = "z", ()
            cx, cy = sx, sy
        elif seg[0] == "M":
            command, values = "M", pts
            cx, cy = sx, sy = pts
        else:
            rel = tuple(p - (cx if i % 2 == 0 else cy) for i, p in enumerate(pts))
            if seg[0] == "L" and rel[1] == 0:
                command, values = "h", rel[:1]
            elif seg[0] == "L" and rel[0] == 0:
                command, values = "v", rel[1:]
            else:
                command, values = seg[0].lower(), rel
            cx, cy = pts[-2], pts[-1]
        if command != last or command not in "lhvcq":
            out.append(command)
            prev = ""
        for v in values:
            s = decimal(v)
            if prev and not s.startswith("-") and not (s.startswith(".") and "." in prev):
                out.append(",")
            out.append(s)
            prev = s
        last = command
    return "".join(out)


def written(path):
    """path_data(path), read back before it is used: the same commands from the same points, every number the same
    tenths, or the script stops (a number, a separator or a repeated command written wrong would draw another shape)."""
    d = path_data(path)
    if [(s[0], *map(tenths, s[1:])) for s in parse_path(d)] != [(s[0], *map(tenths, s[1:])) for s in path]:
        raise Unsupported(f"path data that doesn't read back as its path: {d[:40]}")
    return d


def hex_color(rgb):
    return "#%02x%02x%02x" % rgb


def short_color(rgb):
    """#rrggbb, or #rgb where each pair is one digit twice."""
    h = hex_color(rgb)
    return "#" + h[1::2] if h[1] == h[2] and h[3] == h[4] and h[5] == h[6] else h


def in_circle(box):
    """Whether a box reaches into the square's inscribed circle."""
    if box is None:
        return False
    nx, ny = min(max(SIZE / 2, box[0]), box[2]), min(max(SIZE / 2, box[1]), box[3])
    return math.hypot(nx - SIZE / 2, ny - SIZE / 2) <= SIZE / 2


def in_square(box):
    """Whether a box reaches into the square."""
    return box is not None and box[2] >= 0 and box[3] >= 0 and box[0] <= SIZE and box[1] <= SIZE


def svg(flag, code, keep=in_square):
    """The flag's square as SVG: plain paths, clip paths and gradients, those that reach into it (keep), in one line
    with no comment (data/flags.json says where each flag comes from and its crop). Consecutive paths' common style is
    a group's (styled), and each path still has exactly the style it had."""
    defs, clip_ids = [], set()
    root = []
    open_clips = [(None, root)]  # the clips over the paths written last, outermost first, with their groups' children
    gradients = 0
    prefix = f"flag-{code.lower()}-"
    for op in flag.ops:
        if not keep(op.box()):
            continue
        while len(open_clips) > 1 and tuple(c for c, _ in open_clips[1:]) != op.clips[:len(open_clips) - 1]:
            open_clips.pop()
        for c in op.clips[len(open_clips) - 1:]:
            if c.n not in clip_ids:
                clip_ids.add(c.n)
                defs.append(f'<clipPath id="{prefix}c{c.n}"><path d="{written(c.path)}"/></clipPath>')
            children = []
            open_clips[-1][1].append(("g", ((("clip-path", f"url(#{prefix}c{c.n})"),),), children))
            open_clips.append((c, children))
        attrs = []
        if op.fill is None:
            attrs.append(("fill", "none"))
        elif op.fill[0] == "color":
            if op.fill[1] != (0, 0, 0):
                attrs.append(("fill", short_color(op.fill[1])))
        else:
            gid = f"{prefix}g{gradients}"
            gradients += 1
            stops = "".join(f'<stop offset="{num(o)}" stop-color="{short_color(c)}"'
                            + (f' stop-opacity="{num(a)}"' if a < 1 else "") + "/>" for o, c, a in op.fill[-1])
            if op.fill[0] == "linear":
                (x1, y1), (x2, y2) = op.fill[1], op.fill[2]
                defs.append(f'<linearGradient id="{gid}" gradientUnits="userSpaceOnUse" x1="{num(x1)}" y1="{num(y1)}" '
                            f'x2="{num(x2)}" y2="{num(y2)}">{stops}</linearGradient>')
            else:
                (cx, cy), r = op.fill[1], op.fill[2]
                defs.append(f'<radialGradient id="{gid}" gradientUnits="userSpaceOnUse" cx="{num(cx)}" cy="{num(cy)}" '
                            f'r="{num(max(r, 0.01))}">{stops}</radialGradient>')
            attrs.append(("fill", f"url(#{gid})"))
        if op.fill and op.fill_alpha < 0.995:
            attrs.append(("fill-opacity", num(op.fill_alpha)))
        if op.fill and op.rule == "evenodd":
            attrs.append(("fill-rule", "evenodd"))
        if op.stroke:
            attrs.append(("stroke", short_color(op.stroke[1])))
            if num(op.width) != "1":  # SVG's default width
                attrs.append(("stroke-width", num(op.width)))
            if op.stroke_alpha < 0.995:
                attrs.append(("stroke-opacity", num(op.stroke_alpha)))
            if op.join != "miter":
                attrs.append(("stroke-linejoin", op.join))
            if op.cap != "butt":
                attrs.append(("stroke-linecap", op.cap))
            if op.join == "miter" and op.miter != 4:
                attrs.append(("stroke-miterlimit", num(op.miter)))
        open_clips[-1][1].append(("path", written(op.path), units(attrs)))
    body = styled(root)
    as_drawn(body, as_drawn(root))
    head = f'<svg xmlns="http://www.w3.org/2000/svg" width="{SIZE}" height="{SIZE}" viewBox="0 0 {SIZE} {SIZE}">'
    return head + (f"<defs>{''.join(defs)}</defs>" if defs else "") + "".join(map(element, body)) + "</svg>\n"


OPACITY = {"fill-opacity": "fill", "stroke-opacity": "stroke"}


def units(attrs):
    """A path's attributes as the units a group can take from it: each alone, but a paint with its opacity. CoreSVG
    reads an opacity only on the element that sets its paint: a path's stroke-opacity under its group's stroke is drawn
    opaque (South Georgia's arms, a level or four off). An opacity whose paint is SVG's default, set nowhere, stays on
    its path."""
    out = []
    for k, v in attrs:
        paint = [n for n, u in enumerate(out) if u[0][0] == OPACITY.get(k)]
        if paint:
            out[paint[0]] += ((k, v),)
        else:
            out.append(((k, v),))
    return tuple(out)


def attributes(units):
    return "".join(f' {k}="{v}"' for unit in units for k, v in unit)


def element(item):
    """A ("path", d, attribute units) or ("g", attribute units, children) as SVG."""
    if item[0] == "path":
        return f'<path d="{item[1]}"{attributes(item[2])}/>'
    return f"<g{attributes(item[1])}>" + "".join(map(element, item[2])) + "</g>"


def styled(items):
    """Items with the style that consecutive paths share moved to a group around them (<g fill="#fff">), wherever that
    makes the file smaller: style is inherited, so each path is drawn with exactly the style it had, and the group
    draws nothing of its own. Each run of paths is grouped as a dynamic program finds shortest, then each group's
    paths the same way; a clip group whose paths are one group takes that group's style."""
    out, run = [], []
    for item in items + [None]:
        if item is not None and item[0] == "path":
            run.append(item)
            continue
        out += shortest(run)
        run = []
        if item is not None:
            children = styled(item[2])
            if len(children) == 1 and children[0][0] == "g" and children[0][1][0][0][0] != "clip-path":
                out.append(("g", item[1] + children[0][1], children[0][2]))
            else:
                out.append(("g", item[1], children))
    return out


def as_drawn(items, before=None, inherited=(), clips=()):
    """Each path of items as it is drawn, in order: its data, the style units it has from its groups, its own, its clip
    groups. Given the paths as they were before (styled), it stops the script unless each path has exactly the units it
    had, none of its properties set twice, and every opacity on the element that sets its paint, or on the path itself
    where its paint is set nowhere (units)."""
    out = []
    for item in items:
        if item[0] == "path":
            out.append((item[1], inherited, item[2], clips))
        else:
            clip = tuple(u for u in item[1] if u[0][0] == "clip-path")
            out += as_drawn(item[2], None, inherited + tuple(u for u in item[1] if u not in clip), clips + clip)
    if before is not None:
        if [(d, frozenset(i + o), c) for d, i, o, c in out] != [(d, frozenset(i + o), c) for d, i, o, c in before]:
            raise Unsupported("a path whose style its groups changed")
        for _, inherited, own, _ in out:
            names = [k for unit in inherited + own for k, _ in unit]
            if len(names) != len(set(names)):
                raise Unsupported("a path with a property set twice")
            for unit in inherited + own:
                keys = [k for k, _ in unit]
                for k in keys:
                    if k in OPACITY and OPACITY[k] not in keys and (OPACITY[k] in names or unit in inherited):
                        raise Unsupported("an opacity apart from its paint")
    return out


def shortest(run):
    """Consecutive paths, grouped (styled): best[i] is the fewest characters the first i can be written in, a path
    alone or the last ones in a group of the style units they all have."""
    if len(run) < 2:
        return run
    size = [len(element(p)) for p in run]
    best, choice = [0], [None]
    for i in range(1, len(run) + 1):
        best.append(best[i - 1] + size[i - 1])
        choice.append((i - 1, None))
        common, total = frozenset(u for u in run[i - 1][2] if u[0][0] not in OPACITY), size[i - 1]
        for j in range(i - 2, -1, -1):
            common = common & frozenset(run[j][2])
            if not common:
                break
            total += size[j]
            shared = len(attributes(common))
            cost = best[j] + total - shared * (i - j) + len("<g>") + shared + len("</g>")
            if cost < best[i]:
                best[i], choice[i] = cost, (j, common)
    out, i = [], len(run)
    while i:
        j, common = choice[i]
        if common is None:
            out.append(run[i - 1])
        else:
            group = tuple(a for a in run[j][2] if a in common)
            out.append(("g", group, shortest([("path", p[1], tuple(a for a in p[2] if a not in common))
                                               for p in run[j:i]])))
        i = j
    return out[::-1]


def flatten(checkout, code):
    """A region's flag in its square, or None when the checkout has no such flag."""
    if code in DRAWN:
        path = io.StringIO(DRAWN[code]())
    else:
        path = os.path.join(checkout, "svg", FLOWN.get(code, code) + ".svg")
        if not os.path.exists(path):
            return None
    mode = CROP.get(code, "center")
    try:
        flag = Flag(path, mode, GROUND[code][0] if code in GROUND else None, text=code in TEXT,
                    recolour=None if code in DRAWN else RECOLOUR.get(code))
        missing = sorted(hex_color(c) for c in set(flag.recolour) - flag.recoloured)
        if missing:  # a checkout whose flag no longer has the colour: look at it again
            raise Unsupported(f"no {', '.join(missing)} to recolour")
    except Unsupported as e:
        raise Unsupported(f"{code}: {e}") from None
    for w in sorted(set(flag.warnings)):
        print(f"{code}: {w}", file=sys.stderr)
    return flag


def exemptions(checkout):
    """The regions region-flags' COPYING names as exempt rather than tagged public domain, with their Commons pages."""
    path = os.path.join(checkout, "COPYING")
    if not os.path.exists(path):
        sys.exit(f"no COPYING in {checkout}: it says which flags are exempt rather than public domain")
    with open(path, encoding="utf-8") as f:
        return dict(re.findall(r"^\s*([A-Z]{2}(?:-[A-Z0-9]+)?)\s+(https://\S+)\s*$", f.read(), re.M))


def regions(checkout):
    """Every region the checkout has a flag for (two-letter codes: its subdivisions' flags, US-CA and such, are left
    out), and every flag drawn here."""
    folder = os.path.join(checkout, "svg")
    if not os.path.isdir(folder):
        sys.exit(f"no svg/ in {checkout}")
    codes = {name[:-4] for name in os.listdir(folder) if re.fullmatch(r"[A-Z]{2}\.svg", name)}
    return sorted(codes | set(DRAWN))


def main(checkout, data=DATA):
    exempt = exemptions(checkout)
    texts, info, failed = {}, {}, []
    for code in regions(checkout):
        try:
            flag = flatten(checkout, code)
        except Unsupported as e:
            failed.append(str(e))
            continue
        if flag is None:
            failed.append(f"{code}: no svg/{FLOWN.get(code, code)}.svg in the checkout")
            continue
        drawn = code in DRAWN
        file = FLOWN.get(code, code)
        mode = CROP.get(code, "center")
        try:
            texts[code] = svg(flag, code)
        except Unsupported as e:
            failed.append(f"{code}: {e}")
            continue
        notes = []
        if drawn:
            head, rest = DRAWN[code].__doc__.split(': ', 1)
            notes.append(f"{head.removesuffix(', as SVG')}, drawn by scripts/flags.py ({DRAWN[code].__name__}()) from "
                         f"its specification: {rest}")
            notes[-1] = " ".join(notes[-1].split())
        elif file in exempt:
            notes.append(f"Exempt from copyright under national law rather than tagged public domain: {exempt[file]}")
        if code in RECOLOUR and not drawn:
            notes.append("Recoloured by scripts/flags.py (RECOLOUR) to the colours of the flag's law or standard (the "
                         "script names each one's source): "
                         + ", ".join(f"{old} to {new}" for old, new in RECOLOUR[code].items()) + ".")
        if code in GROUND:
            notes.append(f"Background added: {GROUND[code][0]}, behind {GROUND[code][1]}.")
        if code in TEXT and not drawn:
            notes.append(f"Text left out: {TEXT[code]}.")
        if code in DECISIONS:
            notes.append(DECISIONS[code])
        if code in KEPT:
            notes.append(KEPT[code])
        source = f"scripts/flags.py {DRAWN[code].__name__}()" if drawn else f"svg/{file}.svg"
        info[code] = {"code": code, "source": source, "crop": mode, "notes": notes}
    noted = sorted(set(DECISIONS) | set(FLOWN) | set(KEPT))
    failed += [f"{code}: in DECISIONS, FLOWN or KEPT, but no flag" for code in noted if code not in texts]
    if failed:
        sys.exit("\n".join(["flags the script can't flatten or write:"] + failed))
    out = os.path.join(data, "flags")
    os.makedirs(out, exist_ok=True)
    for old in os.listdir(out):
        if old.endswith(".svg") and old[:-4] not in texts:
            os.remove(os.path.join(out, old))
    for code, text in texts.items():
        with open(os.path.join(out, code + ".svg"), "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
    write_json(os.path.join(data, "flags.json"), info)
    drawn = sorted(c for c in texts if c in DRAWN)
    print(f"{len(texts)} flags in {out}" + (f", {len(drawn)} drawn here ({', '.join(drawn)})" if drawn else ""))


def write_json(path, value):
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(value, f, indent=2, ensure_ascii=False)
        f.write("\n")


if __name__ == "__main__":
    if len(sys.argv) not in (2, 3):
        sys.exit(__doc__)
    main(*sys.argv[1:])
