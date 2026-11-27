#!/usr/bin/env python3
"""
Sprite generator for "Kistenkeller".

Creates every graphic of the game as PNG files in assets/sprites/.
All art is drawn pixel by pixel in code - no external images are used.
The resulting PNGs are committed to the project, so this script only has to
be run again when the art changes (requires Pillow: pip install pillow).

Layouts produced here MUST match js/render/atlas.js.

    tiles.png   8x3 cells of 16x16  (floor, walls, targets, crates, torches ...)
    player.png  3x4 cells of 16x16  (columns: stand, walk A, walk B;
                                     rows: down, up, left, right)
    font.png    16 columns of 6x8 glyph cells (see CHARSET)
    ui.png      panels, cursor, icons, gamepad button glyphs
    light.png   48x48 radial torch light (drawn additively)
    logo.png    title logo
"""
import os
import random
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "sprites")
T = 16


def hexc(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


# ---------------------------------------------------------------- palette --
P = {
    "void": hexc("#0b0a12"),
    "outline": hexc("#140f1c"),
    # walls (cold purple stone)
    "w0": hexc("#16121f"), "w1": hexc("#261f36"), "w2": hexc("#3a3150"),
    "w3": hexc("#544775"), "w4": hexc("#76679c"), "moss": hexc("#3d5a3a"),
    "moss2": hexc("#5c7d45"),
    # floor (warm dark flagstones)
    "f0": hexc("#1c161f"), "f1": hexc("#2c2330"), "f2": hexc("#3a2f3d"),
    "f3": hexc("#4a3c4b"), "f4": hexc("#5b4b5a"),
    # crate
    "c0": hexc("#2e170c"), "c1": hexc("#5a3017"), "c2": hexc("#86491f"),
    "c3": hexc("#b06a2c"), "c4": hexc("#d8934a"),
    "m0": hexc("#3d3d4f"), "m1": hexc("#7c7c94"), "m2": hexc("#c4c4d8"),
    # crate on goal (gilded)
    "g0": hexc("#3a2a08"), "g1": hexc("#7a5a12"), "g2": hexc("#b8891e"),
    "g3": hexc("#e8b93a"), "g4": hexc("#fff0a0"),
    # rune / target
    "r0": hexc("#0f3a44"), "r1": hexc("#1b6b73"), "r2": hexc("#2fb3b0"),
    "r3": hexc("#7ff0e6"), "r4": hexc("#e0fffb"),
    # fire
    "fire0": hexc("#8a2a12"), "fire1": hexc("#e8561e"), "fire2": hexc("#ffae3b"),
    "fire3": hexc("#ffea7a"), "fire4": hexc("#fffbe0"),
    "wood": hexc("#6b4222"), "iron": hexc("#4a4658"),
    # player
    "hair": hexc("#6b3a1e"), "hairL": hexc("#9a5a2c"), "skin": hexc("#f2c49b"),
    "skinS": hexc("#c98f6b"), "eye": hexc("#140f1c"), "tun": hexc("#3a78c9"),
    "tunL": hexc("#6aa6ee"), "tunD": hexc("#28508f"), "belt": hexc("#5a3a1a"),
    "buckle": hexc("#e8c35a"), "pants": hexc("#4a3524"), "boot": hexc("#2b1c14"),
    # ui
    "ui0": hexc("#0b0a12"), "ui1": hexc("#1a1526"), "ui2": hexc("#2a2340"),
    "ui3": hexc("#5a4d78"), "ui4": hexc("#8f80b8"), "gold": hexc("#f2c14e"),
    "goldD": hexc("#a8741a"), "white": hexc("#ffffff"),
}
CLEAR = (0, 0, 0, 0)


def new(w, h):
    return Image.new("RGBA", (w, h), CLEAR)


def px(img, x, y, c):
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), c)


def rect(img, x, y, w, h, c):
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            px(img, xx, yy, c)


def outline(img, color=P["outline"]):
    """Classic 1px sprite outline around all opaque pixels."""
    src = img.copy()
    for y in range(img.height):
        for x in range(img.width):
            if src.getpixel((x, y))[3] != 0:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < img.width and 0 <= ny < img.height and src.getpixel((nx, ny))[3] == 255:
                    img.putpixel((x, y), color)
                    break
    return img


def blit(dst, src, x, y):
    dst.alpha_composite(src, (x, y))


# ------------------------------------------------------------------ tiles --
def floor_tile(seed, crack=False, pebbles=False):
    rnd = random.Random(seed)
    img = new(T, T)
    rect(img, 0, 0, T, T, P["f2"])
    # Two staggered flagstones per tile with dark grout.
    for x in range(T):
        px(img, x, 7, P["f0"])
        px(img, x, 15, P["f0"])
    for y in range(0, 7):
        px(img, 9, y, P["f0"])
    for y in range(8, 15):
        px(img, 3, y, P["f0"])
    # Bevel: light top-left, dark bottom-right on each stone.
    stones = [(0, 0, 9, 7), (10, 0, 6, 7), (0, 8, 3, 7), (4, 8, 12, 7)]
    for sx, sy, sw, sh in stones:
        for x in range(sx, sx + sw):
            px(img, x, sy, P["f3"])
            px(img, x, sy + sh - 1, P["f1"])
        for y in range(sy, sy + sh):
            px(img, sx, y, P["f3"])
        px(img, sx, sy, P["f4"])
    # Speckle noise for texture.
    for _ in range(14):
        x, y = rnd.randrange(T), rnd.randrange(T)
        if img.getpixel((x, y)) == P["f2"]:
            px(img, x, y, rnd.choice([P["f1"], P["f3"]]))
    if crack:
        x, y = 5, 1
        for _ in range(6):
            px(img, x, y, P["f0"])
            x += rnd.choice([0, 1])
            y += 1
    if pebbles:
        for (x, y) in ((11, 11), (13, 12), (6, 3)):
            px(img, x, y, P["f4"])
            px(img, x + 1, y + 1, P["f0"])
    return img


def wall_top():
    """Upper surface of a wall block (used when another wall lies below)."""
    img = new(T, T)
    rect(img, 0, 0, T, T, P["w1"])
    for (sx, sy, sw, sh) in ((0, 0, 8, 8), (8, 0, 8, 8), (0, 8, 8, 8), (8, 8, 8, 8)):
        rect(img, sx + 1, sy + 1, sw - 2, sh - 2, P["w2"])
        for x in range(sx + 1, sx + sw - 1):
            px(img, x, sy + 1, P["w3"])
        for y in range(sy + 1, sy + sh - 1):
            px(img, sx + 1, y, P["w3"])
    rnd = random.Random(7)
    for _ in range(8):
        px(img, rnd.randrange(T), rnd.randrange(T), P["w1"])
    return img


def wall_front(variant=0):
    """Front face of a wall (bricks) - used when floor lies below the wall."""
    img = new(T, T)
    rect(img, 0, 0, T, T, P["w2"])
    # Cap strip on top.
    rect(img, 0, 0, T, 3, P["w3"])
    rect(img, 0, 0, T, 1, P["w4"])
    rect(img, 0, 3, T, 1, P["w0"])
    # Brick courses (4px high) with offset joints.
    for row, y in enumerate((4, 8, 12)):
        rect(img, 0, y + 3, T, 1, P["w1"])
        off = 0 if row % 2 == 0 else 4
        for jx in range(off, T + 8, 8):
            for yy in range(y, y + 3):
                px(img, jx, yy, P["w1"])
            # highlight on brick top-left
            for xx in range(jx + 1, jx + 7):
                px(img, xx, y, P["w3"])
    rect(img, 0, 15, T, 1, P["w0"])
    if variant == 1:  # moss
        for (x, y) in ((2, 4), (3, 4), (3, 5), (4, 4), (11, 8), (12, 8), (12, 9), (13, 12), (13, 13)):
            px(img, x, y, P["moss2"] if y % 2 == 0 else P["moss"])
    if variant == 2:  # crack
        x = 9
        for y in range(4, 15):
            px(img, x, y, P["w0"])
            if y % 3 == 0:
                x += 1
    return img


def shadow_top():
    img = new(T, T)
    for y in range(6):
        a = int(150 * (1 - y / 6))
        rect(img, 0, y, T, 1, (0, 0, 0, a))
    return img


def shadow_left():
    img = new(T, T)
    for x in range(4):
        a = int(90 * (1 - x / 4))
        rect(img, x, 0, 1, T, (0, 0, 0, a))
    return img


def target(frame):
    """Glowing floor rune, 4 pulsing frames."""
    img = new(T, T)
    bright = [0, 1, 2, 1][frame]
    ring = [P["r1"], P["r2"], P["r3"]][bright]
    core = [P["r2"], P["r3"], P["r4"]][bright]
    # Diamond-shaped rune ring.
    pts = [(7, 2), (8, 2), (9, 3), (10, 4), (11, 5), (12, 6), (13, 7), (13, 8), (12, 9),
           (11, 10), (10, 11), (9, 12), (8, 13), (7, 13), (6, 12), (5, 11), (4, 10),
           (3, 9), (2, 8), (2, 7), (3, 6), (4, 5), (5, 4), (6, 3)]
    for (x, y) in pts:
        px(img, x, y, ring)
    # inner cross
    for i in range(5, 11):
        px(img, i, 7 if i < 8 else 8, P["r1"])
    rect(img, 6, 6, 4, 4, P["r1"])
    rect(img, 7, 7, 2, 2, core)
    # corner sparks that rotate with the frame
    sparks = [(7, 0), (15, 7), (8, 15), (0, 8)]
    sx, sy = sparks[frame]
    px(img, sx, sy, P["r3"])
    return img


def crate(gold=False):
    k = ("g0", "g1", "g2", "g3", "g4") if gold else ("c0", "c1", "c2", "c3", "c4")
    c0, c1, c2, c3, c4 = (P[n] for n in k)
    img = new(T, T)
    # drop shadow
    rect(img, 2, 15, 13, 1, (0, 0, 0, 110))
    rect(img, 15, 3, 1, 12, (0, 0, 0, 70))
    # body
    rect(img, 1, 1, 14, 14, c0)
    rect(img, 2, 2, 12, 12, c2)
    # planks
    for y in (5, 9):
        rect(img, 4, y, 8, 1, c1)
    # frame
    rect(img, 2, 2, 12, 2, c3)
    rect(img, 2, 12, 12, 2, c1)
    rect(img, 2, 2, 2, 12, c3)
    rect(img, 12, 2, 2, 12, c1)
    rect(img, 2, 2, 12, 1, c4)
    rect(img, 2, 2, 1, 11, c4)
    # diagonal brace
    for i in range(8):
        px(img, 4 + i, 11 - i, c3)
        px(img, 4 + i, 12 - i if 12 - i < 12 else 11, c1)
    # nails / metal corners
    metal = (P["g4"], P["g3"]) if gold else (P["m2"], P["m1"])
    for (x, y) in ((3, 3), (12, 3), (3, 12), (12, 12)):
        px(img, x, y, metal[0])
    if gold:
        # glowing rune emblem in the middle
        rect(img, 7, 6, 2, 4, P["r3"])
        rect(img, 6, 7, 4, 2, P["r3"])
        px(img, 7, 7, P["r4"])
    return img


def player_shadow():
    img = new(T, T)
    for x in range(4, 12):
        px(img, x, 14, (0, 0, 0, 90))
    for x in range(5, 11):
        px(img, x, 15, (0, 0, 0, 60))
    return img


def torch(frame):
    """Wall sconce with animated flame (overlay for wall_front)."""
    img = new(T, T)
    # iron bracket
    rect(img, 6, 10, 4, 1, P["iron"])
    rect(img, 7, 11, 2, 2, P["iron"])
    rect(img, 7, 7, 2, 3, P["wood"])
    shapes = [
        [(7, 6), (8, 6), (7, 5), (8, 5), (7, 4), (8, 3)],
        [(7, 6), (8, 6), (7, 5), (8, 5), (7, 4), (7, 3), (6, 5)],
        [(7, 6), (8, 6), (7, 5), (8, 5), (8, 4), (8, 3), (9, 5)],
        [(7, 6), (8, 6), (7, 5), (8, 5), (7, 4), (8, 4), (7, 2)],
    ][frame]
    for (x, y) in shapes:
        px(img, x, y, P["fire2"])
    px(img, 7, 6, P["fire3"])
    px(img, 8, 6, P["fire3"])
    px(img, 7 + frame % 2, 5, P["fire4"])
    outline(img, P["fire0"])
    # re-draw bracket over the flame outline where they touch
    rect(img, 7, 7, 2, 3, P["wood"])
    return img


def void_tile():
    img = new(T, T)
    rect(img, 0, 0, T, T, P["void"])
    rnd = random.Random(99)
    for _ in range(3):
        px(img, rnd.randrange(T), rnd.randrange(T), hexc("#15121f"))
    return img


def build_tiles():
    sheet = new(T * 8, T * 3)
    row0 = [floor_tile(1), floor_tile(2, crack=True), floor_tile(3, pebbles=True), wall_top(),
            wall_front(0), wall_front(1), shadow_top(), shadow_left()]
    row1 = [target(0), target(1), target(2), target(3), crate(False), crate(True),
            player_shadow(), void_tile()]
    row2 = [torch(0), torch(1), torch(2), torch(3), wall_front(2)]
    for r, row in enumerate((row0, row1, row2)):
        for c, tile in enumerate(row):
            blit(sheet, tile, c * T, r * T)
    sheet.save(os.path.join(OUT, "tiles.png"))
    return sheet


# ----------------------------------------------------------------- player --
def draw_player(direction, frame):
    """direction: down/up/right ; frame: 0 stand, 1 walk A, 2 walk B."""
    img = new(T, T)
    bob = 1 if frame != 0 else 0          # body dips while walking
    lstep = {0: 0, 1: 1, 2: -1}[frame]     # leg offsets
    if direction in ("down", "up"):
        # legs
        lh = 2 + (1 if lstep > 0 else 0)
        rh = 2 + (1 if lstep < 0 else 0)
        rect(img, 5, 12, 2, lh - 1, P["pants"])
        rect(img, 9, 12, 2, rh - 1, P["pants"])
        rect(img, 5, 11 + lh, 2, 1, P["boot"])
        rect(img, 9, 11 + rh, 2, 1, P["boot"])
        if frame == 0:
            rect(img, 5, 13, 2, 1, P["boot"])
            rect(img, 9, 13, 2, 1, P["boot"])
        y0 = 1 + bob
        # body
        rect(img, 4, y0 + 7, 8, 4, P["tun"])
        rect(img, 5, y0 + 7, 1, 3, P["tunL"])
        rect(img, 10, y0 + 7, 1, 3, P["tunD"])
        rect(img, 4, y0 + 10, 8, 1, P["belt"])
        if direction == "down":
            rect(img, 7, y0 + 10, 2, 1, P["buckle"])
        # arms swing opposite to legs
        la = -lstep
        rect(img, 3, y0 + 7 + max(0, la), 1, 2, P["tunD"])
        rect(img, 3, y0 + 9 + max(0, la), 1, 1, P["skin"])
        rect(img, 12, y0 + 7 + max(0, -la), 1, 2, P["tunD"])
        rect(img, 12, y0 + 9 + max(0, -la), 1, 1, P["skin"])
        # head
        rect(img, 4, y0, 8, 3, P["hair"])
        rect(img, 5, y0 - 0, 3, 1, P["hairL"])
        if direction == "down":
            rect(img, 5, y0 + 3, 6, 3, P["skin"])
            rect(img, 4, y0 + 3, 1, 2, P["hair"])
            rect(img, 11, y0 + 3, 1, 2, P["hair"])
            rect(img, 6, y0 + 6, 4, 1, P["skinS"])
            px(img, 6, y0 + 4, P["eye"])
            px(img, 9, y0 + 4, P["eye"])
            rect(img, 5, y0 + 2, 6, 1, P["hair"])
            px(img, 7, y0 + 2, P["skin"])
        else:
            rect(img, 4, y0 + 3, 8, 3, P["hair"])
            rect(img, 5, y0 + 6, 6, 1, P["hair"])
            rect(img, 6, y0 + 1, 3, 1, P["hairL"])
            px(img, 4, y0 + 4, P["skinS"])
            px(img, 11, y0 + 4, P["skinS"])
    else:  # right (left is mirrored)
        # legs: stride front/back
        if frame == 0:
            rect(img, 6, 12, 2, 2, P["pants"]); rect(img, 6, 14, 3, 1, P["boot"])
            rect(img, 8, 12, 2, 2, P["pants"]); rect(img, 8, 14, 3, 1, P["boot"])
        elif frame == 1:
            rect(img, 5, 12, 2, 2, P["pants"]); rect(img, 4, 14, 3, 1, P["boot"])
            rect(img, 9, 12, 2, 1, P["pants"]); rect(img, 9, 13, 3, 1, P["boot"])
        else:
            rect(img, 9, 12, 2, 2, P["pants"]); rect(img, 9, 14, 3, 1, P["boot"])
            rect(img, 5, 12, 2, 1, P["pants"]); rect(img, 4, 13, 3, 1, P["boot"])
        y0 = 1 + bob
        rect(img, 5, y0 + 7, 6, 4, P["tun"])
        rect(img, 5, y0 + 7, 1, 3, P["tunD"])
        rect(img, 10, y0 + 7, 1, 3, P["tunL"])
        rect(img, 5, y0 + 10, 6, 1, P["belt"])
        # front arm (pushing forward)
        ax = {0: 0, 1: 1, 2: -1}[frame]
        rect(img, 7 + ax, y0 + 7, 2, 2, P["tunD"])
        rect(img, 7 + ax, y0 + 9, 2, 1, P["skin"])
        # head in profile
        rect(img, 5, y0, 7, 3, P["hair"])
        rect(img, 6, y0, 3, 1, P["hairL"])
        rect(img, 5, y0 + 3, 2, 3, P["hair"])
        rect(img, 7, y0 + 3, 5, 3, P["skin"])
        rect(img, 7, y0 + 6, 4, 1, P["skinS"])
        px(img, 12, y0 + 4, P["skin"])  # nose
        px(img, 10, y0 + 4, P["eye"])
        px(img, 7, y0 + 4, P["skinS"])  # ear
    return outline(img)


def build_player():
    sheet = new(T * 3, T * 4)
    for r, d in enumerate(("down", "up", "left", "right")):
        for f in range(3):
            if d == "left":
                spr = draw_player("right", f).transpose(Image.FLIP_LEFT_RIGHT)
            else:
                spr = draw_player(d, f)
            blit(sheet, spr, f * T, r * T)
    sheet.save(os.path.join(OUT, "player.png"))
    return sheet


# ------------------------------------------------------------------- font --
CHARSET = (" !\"#%'()*+,-./0123456789:;<=>?"
           "ABCDEFGHIJKLMNOPQRSTUVWXYZ[]_ÄÖÜ" + "\u2190\u2191\u2192\u2193")
GLYPHS = {
    " ": ["     "] * 7,
    "!": ["  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "     ", "  #  "],
    "\"": [" # # ", " # # ", "     ", "     ", "     ", "     ", "     "],
    "#": [" # # ", "#####", " # # ", " # # ", "#####", " # # ", "     "],
    "%": ["##  #", "## # ", "  #  ", "  #  ", " # ##", "#  ##", "     "],
    "'": ["  #  ", "  #  ", "     ", "     ", "     ", "     ", "     "],
    "(": ["   # ", "  #  ", " #   ", " #   ", " #   ", "  #  ", "   # "],
    ")": [" #   ", "  #  ", "   # ", "   # ", "   # ", "  #  ", " #   "],
    "*": ["     ", "# # #", " ### ", "#####", " ### ", "# # #", "     "],
    "+": ["     ", "  #  ", "  #  ", "#####", "  #  ", "  #  ", "     "],
    ",": ["     ", "     ", "     ", "     ", "     ", "  #  ", " #   "],
    "-": ["     ", "     ", "     ", " ### ", "     ", "     ", "     "],
    ".": ["     ", "     ", "     ", "     ", "     ", "     ", "  #  "],
    "/": ["    #", "   # ", "   # ", "  #  ", " #   ", " #   ", "#    "],
    "0": [" ### ", "#   #", "#  ##", "# # #", "##  #", "#   #", " ### "],
    "1": ["  #  ", " ##  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
    "2": [" ### ", "#   #", "    #", "  ## ", " #   ", "#    ", "#####"],
    "3": [" ### ", "#   #", "    #", "  ## ", "    #", "#   #", " ### "],
    "4": ["   # ", "  ## ", " # # ", "#  # ", "#####", "   # ", "   # "],
    "5": ["#####", "#    ", "#### ", "    #", "    #", "#   #", " ### "],
    "6": [" ### ", "#    ", "#    ", "#### ", "#   #", "#   #", " ### "],
    "7": ["#####", "    #", "   # ", "  #  ", " #   ", " #   ", " #   "],
    "8": [" ### ", "#   #", "#   #", " ### ", "#   #", "#   #", " ### "],
    "9": [" ### ", "#   #", "#   #", " ####", "    #", "    #", " ### "],
    ":": ["     ", "  #  ", "     ", "     ", "     ", "  #  ", "     "],
    ";": ["     ", "  #  ", "     ", "     ", "     ", "  #  ", " #   "],
    "<": ["   # ", "  #  ", " #   ", "#    ", " #   ", "  #  ", "   # "],
    "=": ["     ", "     ", "#####", "     ", "#####", "     ", "     "],
    ">": [" #   ", "  #  ", "   # ", "    #", "   # ", "  #  ", " #   "],
    "?": [" ### ", "#   #", "    #", "   # ", "  #  ", "     ", "  #  "],
    "A": [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
    "B": ["#### ", "#   #", "#   #", "#### ", "#   #", "#   #", "#### "],
    "C": [" ### ", "#   #", "#    ", "#    ", "#    ", "#   #", " ### "],
    "D": ["#### ", "#   #", "#   #", "#   #", "#   #", "#   #", "#### "],
    "E": ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"],
    "F": ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#    "],
    "G": [" ### ", "#   #", "#    ", "# ###", "#   #", "#   #", " ####"],
    "H": ["#   #", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
    "I": [" ### ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
    "J": ["  ###", "   # ", "   # ", "   # ", "   # ", "#  # ", " ##  "],
    "K": ["#   #", "#  # ", "# #  ", "##   ", "# #  ", "#  # ", "#   #"],
    "L": ["#    ", "#    ", "#    ", "#    ", "#    ", "#    ", "#####"],
    "M": ["#   #", "## ##", "# # #", "# # #", "#   #", "#   #", "#   #"],
    "N": ["#   #", "##  #", "# # #", "#  ##", "#   #", "#   #", "#   #"],
    "O": [" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
    "P": ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "],
    "Q": [" ### ", "#   #", "#   #", "#   #", "# # #", "#  # ", " ## #"],
    "R": ["#### ", "#   #", "#   #", "#### ", "# #  ", "#  # ", "#   #"],
    "S": [" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "],
    "T": ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
    "U": ["#   #", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
    "V": ["#   #", "#   #", "#   #", "#   #", "#   #", " # # ", "  #  "],
    "W": ["#   #", "#   #", "#   #", "# # #", "# # #", "# # #", " # # "],
    "X": ["#   #", "#   #", " # # ", "  #  ", " # # ", "#   #", "#   #"],
    "Y": ["#   #", "#   #", " # # ", "  #  ", "  #  ", "  #  ", "  #  "],
    "Z": ["#####", "    #", "   # ", "  #  ", " #   ", "#    ", "#####"],
    "[": [" ### ", " #   ", " #   ", " #   ", " #   ", " #   ", " ### "],
    "]": [" ### ", "   # ", "   # ", "   # ", "   # ", "   # ", " ### "],
    "_": ["     ", "     ", "     ", "     ", "     ", "     ", "#####"],
    "Ä": ["#   #", " ### ", "#   #", "#   #", "#####", "#   #", "#   #"],
    "Ö": ["#   #", " ### ", "#   #", "#   #", "#   #", "#   #", " ### "],
    "Ü": ["#   #", "     ", "#   #", "#   #", "#   #", "#   #", " ### "],
    "\u2190": ["     ", "  #  ", " #   ", "#####", " #   ", "  #  ", "     "],
    "\u2191": ["  #  ", " ### ", "# # #", "  #  ", "  #  ", "  #  ", "     "],
    "\u2192": ["     ", "  #  ", "   # ", "#####", "   # ", "  #  ", "     "],
    "\u2193": ["  #  ", "  #  ", "  #  ", "# # #", " ### ", "  #  ", "     "],
}
GW, GH, COLS = 6, 8, 16


def build_font():
    rows = (len(CHARSET) + COLS - 1) // COLS
    img = new(COLS * GW, rows * GH)
    for i, ch in enumerate(CHARSET):
        g = GLYPHS[ch]
        assert len(g) == 7 and all(len(r) == 5 for r in g), ch
        ox, oy = (i % COLS) * GW, (i // COLS) * GH
        for y, row in enumerate(g):
            for x, c in enumerate(row):
                if c == "#":
                    px(img, ox + x, oy + y, P["white"])
    img.save(os.path.join(OUT, "font.png"))
    return img


# --------------------------------------------------------------------- ui --
def panel(border, fill, light):
    img = new(24, 24)
    rect(img, 0, 0, 24, 24, P["ui0"])
    rect(img, 1, 1, 22, 22, border)
    rect(img, 2, 2, 20, 20, P["ui0"])
    rect(img, 3, 3, 18, 18, fill)
    rect(img, 3, 3, 18, 1, light)
    rect(img, 3, 3, 1, 18, light)
    # rivets
    for (x, y) in ((1, 1), (22, 1), (1, 22), (22, 22)):
        px(img, x, y, P["gold"])
    return img


def cursor():
    img = new(8, 8)
    for y in range(7):
        w = 4 - abs(3 - y)
        rect(img, 1, y, w, 1, P["gold"])
    px(img, 1, 3, P["white"])
    return img


def lock_icon():
    img = new(8, 8)
    rect(img, 2, 0, 4, 1, P["ui4"])
    rect(img, 1, 1, 1, 3, P["ui4"])
    rect(img, 6, 1, 1, 3, P["ui4"])
    rect(img, 0, 3, 8, 5, P["ui3"])
    rect(img, 0, 3, 8, 1, P["ui4"])
    rect(img, 3, 5, 2, 2, P["ui0"])
    return img


def star(filled):
    img = new(8, 8)
    shape = ["   #    ", "   #    ", "  ###   ", "#######", " ##### ", "  ###  ", " ## ## ", " #   # "]
    for y, row in enumerate(shape):
        for x, c in enumerate(row):
            if c == "#":
                px(img, x, y, P["gold"] if filled else P["ui3"])
    if filled:
        px(img, 3, 2, P["white"])
    return img


def button(letter_color, bg, letter):
    img = new(9, 9)
    for y in range(9):
        for x in range(9):
            if (x - 4) ** 2 + (y - 4) ** 2 <= 17:
                px(img, x, y, bg)
    g = GLYPHS[letter]
    for y, row in enumerate(g):
        for x, c in enumerate(row):
            if c == "#" and y < 7:
                px(img, 2 + x, 1 + y, letter_color)
    return img


def start_button():
    img = new(15, 9)
    rect(img, 1, 0, 13, 9, P["ui3"])
    rect(img, 0, 1, 15, 7, P["ui3"])
    for (x0) in (4, 7, 10):
        rect(img, x0, 3, 2, 1, P["white"])
        rect(img, x0, 5, 2, 1, P["white"])
    return img


def key_cap():
    img = new(9, 9)
    rect(img, 0, 0, 9, 9, P["ui0"])
    rect(img, 1, 0, 7, 8, P["ui4"])
    rect(img, 0, 1, 9, 7, P["ui4"])
    rect(img, 1, 1, 7, 6, P["ui2"])
    return img


def build_ui():
    img = new(128, 48)
    blit(img, panel(P["ui3"], P["ui1"], P["ui2"]), 0, 0)
    blit(img, panel(P["gold"], P["ui2"], P["ui3"]), 24, 0)
    blit(img, panel(P["ui2"], P["ui0"], P["ui1"]), 48, 0)
    blit(img, cursor(), 72, 0)
    blit(img, lock_icon(), 80, 0)
    blit(img, star(True), 88, 0)
    blit(img, star(False), 96, 0)
    blit(img, button(P["white"], hexc("#3aa04a"), "A"), 0, 24)
    blit(img, button(P["white"], hexc("#c8403a"), "B"), 10, 24)
    blit(img, button(P["outline"], hexc("#e8c33a"), "Y"), 20, 24)
    blit(img, button(P["white"], hexc("#3a6ac8"), "X"), 30, 24)
    blit(img, start_button(), 40, 24)
    blit(img, key_cap(), 56, 24)
    img.save(os.path.join(OUT, "ui.png"))
    return img


# ------------------------------------------------------------------ light --
def build_light():
    size = 48
    img = new(size, size)
    c = (size - 1) / 2
    for y in range(size):
        for x in range(size):
            d = ((x - c) ** 2 + (y - c) ** 2) ** 0.5 / c
            if d < 1:
                # quantised falloff for a retro banded look
                band = int((1 - d) * 5) / 5
                a = int(70 * band)
                px(img, x, y, (255, 160, 70, a))
    img.save(os.path.join(OUT, "light.png"))


# ------------------------------------------------------------------- logo --
def build_logo(text="KISTENKELLER", scale=3):
    w = len(text) * GW * scale + 6
    h = GH * scale + 6
    img = new(w, h)
    grad = [hexc("#fff0a0"), hexc("#ffd35a"), hexc("#f2a93a"), hexc("#e0772a"),
            hexc("#c2521e"), hexc("#9a3a18"), hexc("#7a2a12")]
    shadow = new(w, h)
    for i, ch in enumerate(text):
        g = GLYPHS[ch]
        for gy, row in enumerate(g):
            for gx, c in enumerate(row):
                if c != "#":
                    continue
                for sy in range(scale):
                    for sx in range(scale):
                        x = 3 + (i * GW + gx) * scale + sx
                        y = 2 + gy * scale + sy
                        px(img, x, y, grad[gy])
                        px(shadow, x + 2, y + 3, P["outline"])
    outline(img, P["outline"])
    # highlight pixel at the top-left of every glyph block
    base = new(w, h)
    blit(base, shadow, 0, 0)
    blit(base, img, 0, 0)
    base.save(os.path.join(OUT, "logo.png"))


def build_favicon():
    img = crate(False).resize((32, 32), Image.NEAREST)
    img.save(os.path.join(ROOT, "assets", "favicon.png"))


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    build_tiles()
    build_player()
    build_font()
    build_ui()
    build_light()
    build_logo()
    build_favicon()
    print("Sprites written to", OUT)
    print("CHARSET =", repr(CHARSET))
