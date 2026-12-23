"""Original 2D pixel-art cat weapon sprites. Run: python3 scripts/cat_sprites.py src/assets/sprites/cat src/assets/sprites/cat"""
import os, sys
from PIL import Image

PAL = {
 'o': (255,155,66), 'O': (217,102,31), 'w': (255,255,255), 'W': (220,225,235), 'p': (255,159,184), 'P': (230,90,140),
 'g': (160,166,176), 'G': (100,106,118), 'r': (255,45,45), 'R': (170,20,30), 'b': (163,124,82), 'B': (110,78,50),
 'y': (255,210,63), 'Y': (220,160,20), 'c': (127,211,255), 'C': (47,125,225), 'v': (179,136,255), 'V': (120,80,200),
 'n': (155,197,61), 'N': (90,140,40), 't': (232,201,160), 'k': (27,27,31), 'e': (40,40,48),
}
OUT = (20, 16, 28)

def parse(rows):
    rows = [r.ljust(16, '.')[:16] for r in rows]
    rows += ['.' * 16] * (16 - len(rows))
    return [list(r) for r in rows]

def outline(g):
    h, w = len(g), len(g[0])
    out = [row[:] for row in g]
    for y in range(h):
        for x in range(w):
            if g[y][x] != '.':
                continue
            for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                xx, yy = x+dx, y+dy
                if 0 <= xx < w and 0 <= yy < h and g[yy][xx] not in '.#':
                    out[y][x] = '#'
                    break
    return out

def to_img(g, scale):
    h, w = len(g), len(g[0])
    im = Image.new('RGBA', (w, h), (0,0,0,0))
    for y in range(h):
        for x in range(w):
            c = g[y][x]
            if c == '.': continue
            rgb = OUT if c == '#' else PAL[c]
            im.putpixel((x, y), rgb + (255,))
    return im.resize((w*scale, h*scale), Image.NEAREST)

def rot(g, n):
    for _ in range(n % 4):
        g = [list(r) for r in zip(*g[::-1])]
    return g

def shift(g, dx, dy):
    h, w = len(g), len(g[0])
    out = [['.']*w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            xx, yy = x+dx, y+dy
            if 0 <= xx < w and 0 <= yy < h: out[yy][xx] = g[y][x]
    return out

def recolor(g, m):
    return [[m.get(c, c) for c in r] for r in g]

def frames(spec):
    base = parse(spec['art'])
    alt = parse(spec['alt']) if 'alt' in spec else None
    mode = spec.get('anim', 'bob')
    fs = []
    for i in range(4):
        g = alt if (alt and i % 2 == 1) else base
        if mode == 'spin': g = rot(g, i)
        elif mode == 'bob': g = shift(g, 0, [0, -1, -2, -1][i])
        elif mode == 'shake': g = shift(g, [0, 1, 0, -1][i], 0)
        elif mode == 'pulse': g = g if i % 2 == 0 else recolor(g, spec.get('flash', {}))
        elif mode == 'swing': g = shift(g, [0, 1, 2, 1][i], [0, -1, 0, 1][i])
        fs.append(outline(g))
    return fs

S = {}
S['rotan'] = dict(anim='swing', art=[  # paw with claws
 "................",
 "...w..w..w......",
 "..oo.oo.oo......",
 "..oo.oo.oo..w...",
 "..oo.oo.oo.oo...",
 "...........oo...",
 "..ooooooooo.....",
 ".ooooppoooooo...",
 ".oooppppoooooo..",
 ".oooppppooooooo.",
 ".ooooppoooooooo.",
 "..oooooooooooo..",
 "...oooooooooo...",
 "....ooOOOooo....",
 "................",
], alt=[
 "................",
 "................",
 "..oo.oo.oo......",
 "..oo.oo.oo......",
 "..oo.oo.oo.oo...",
 "...........oo...",
 "..ooooooooo.....",
 ".ooooppoooooo...",
 ".oooppppoooooo..",
 ".oooppppooooooo.",
 ".ooooppoooooooo.",
 "..oooooooooooo..",
 "...oooooooooo...",
 "....ooOOOooo....",
])
S['belt'] = dict(anim='spin', art=[  # yarn ball
 "................",
 ".....pppppp.....",
 "...ppPppppPpp...",
 "..pPpppppppPpp..",
 "..ppPpppppPppp..",
 ".pppPPpppPPpppp.",
 ".ppppPPpPPppppp.",
 ".pppppPPPpppppp.",
 ".ppppPPpPPppppp.",
 ".pppPPpppPPpppp.",
 "..ppPpppppPppp..",
 "..pPpppppppPpp..",
 "...ppPppppPpp...",
 ".....pppppp..PP.",
 "...............P",
])
S['pua'] = dict(anim='shake', art=[  # purring cat face, closed eyes
 "................",
 "..o.........o...",
 "..oo.......oo...",
 "..ooo.....ooo...",
 "..ooooooooooo...",
 ".ooooooooooooo..",
 ".ooOOooooOOooo..",
 ".ooooooooooooo..",
 ".oooooopoooooo..",
 ".ooooowwwooooo..",
 "..oooooooooooo..",
 "...ooooooooo....",
 "................",
 ".v.v.......v.v..",
 "..v.........v...",
])
S['slipper'] = dict(anim='shake', art=[  # toy mouse
 "................",
 "................",
 "....pp..........",
 "...pgpp.........",
 "...ggggg........",
 "..ggggggggg.....",
 ".kgggggggggg....",
 "..pggggggggggg..",
 "...ggggggggggg..",
 "....WWWWWWWW..pp",
 "............pp..",
 "..........pp....",
], alt=[
 "................",
 "................",
 "....pp..........",
 "...pgpp.........",
 "...ggggg........",
 "..ggggggggg.....",
 ".kgggggggggg....",
 "..pggggggggggg..",
 "...ggggggggggg.p",
 "....WWWWWWWW.pp.",
 "..............p.",
 "...............p",
])
S['hanger'] = dict(anim='spin', art=[  # dried fish
 "................",
 "................",
 "................",
 "...........c..c.",
 "....cccc....cc..",
 "..ccccccccc.cc..",
 ".ckcccCcCccccc..",
 ".cccccCcCcccc...",
 "..WWWWWWWWWccc..",
 "....WWWW....cc..",
 "...........c..c.",
])
S['relatives'] = dict(anim='pulse', flash={'n': 'y'}, art=[  # staring eyes
 "................",
 "................",
 "..o.........o...",
 ".ooo.......ooo..",
 ".ooooooooooooo..",
 "ooooooooooooooo.",
 "oonnnooooonnnoo.",
 "onnknnooonnknno.",
 "onnknnooonnknno.",
 "oonnnooooonnnoo.",
 "ooooooopoooooo..",
 ".ooooooooooooo..",
 "..ooooooooooo...",
], alt=[
 "................",
 "................",
 "..o.........o...",
 ".ooo.......ooo..",
 ".ooooooooooooo..",
 "ooooooooooooooo.",
 "ooooooooooooooo.",
 "oOOOOOoooOOOOOo.",
 "ooooooooooooooo.",
 "ooooooooooooooo.",
 "ooooooopoooooo..",
 ".ooooooooooooo..",
 "..ooooooooooo...",
])
S['tehtarik'] = dict(anim='pulse', flash={'r': 'w', 'R': 'r'}, art=[  # laser dot
 "................",
 "................",
 "................",
 "......RRRR......",
 ".....RrrrrR.....",
 "....RrrwwrrR....",
 "....RrwwwwrR....",
 "....RrwwwwrR....",
 "....RrrwwrrR....",
 ".....RrrrrR.....",
 "......RRRR......",
])
S['durian'] = dict(anim='spin', art=[  # hairball
 "................",
 "......b.b.......",
 "....bbbBbbb.....",
 "...bBbbbbBbb....",
 "..bbbBbBbbbbb...",
 ".bbBbbbbbbBbbb..",
 "..bbbbBbbbbbbb..",
 ".bbBbbbbbBbBbbb.",
 "..bbbbbBbbbbbb..",
 "...bbBbbbbBbb...",
 "....bbbbBbb.....",
 "......b..b......",
])
S['sambal'] = dict(anim='bob', art=[  # litter box with stink
 "....n...n.......",
 "...n...n...n....",
 "....n...n.n.....",
 "...n...n...n....",
 "................",
 ".CCCCCCCCCCCCCC.",
 ".CtttBtttttBttC.",
 ".CttttttBtttttC.",
 ".CCCCCCCCCCCCCC.",
 "..CCCCCCCCCCCC..",
])
S['grab'] = dict(anim='bob', art=[  # zooming cat, side view
 "................",
 "...........o.o..",
 "...........ooo..",
 "..........ooko..",
 "o.......oooooop.",
 ".o..ooooooooo...",
 "..oooOoooOooo...",
 "...ooooooooo....",
 "...o.o...o.o....",
 "..o...o.o...o...",
], alt=[
 "................",
 "...........o.o..",
 "...........ooo..",
 "..........ooko..",
 ".o......oooooop.",
 "..o.ooooooooo...",
 "..oooOoooOooo...",
 "...ooooooooo....",
 "....oo...oo.....",
 "....oo...oo.....",
])
S['aircond'] = dict(anim='shake', art=[  # hissing face
 "..o.........o...",
 ".ooo.......ooo..",
 ".ooooooooooooo..",
 "ooooooooooooooo.",
 "oOyyOoooooOyyOo.",
 "ooykyoooooykyoo.",
 "ooooooopooooooo.",
 "oooowRRRRRwoooo.",
 "oooowRrrrRwoooo.",
 ".ooooRRRRRoooo..",
 "..ooooooooooo...",
 "................",
 "c.c.c.c.c.c.c.c.",
 ".c.c.c.c.c.c.c..",
])
S['lottery'] = dict(anim='spin', art=[  # vase knocked over
 "................",
 ".....vvvvvv.....",
 "......vvvv......",
 ".....vvvvvv.....",
 "....vvVvvVvv....",
 "...vvvVvvVvvv...",
 "...vyyyyyyyyv...",
 "...vvvvvvvvvv...",
 "....vvVvvVvv....",
 ".....vvvvvv.....",
 "......VVVV......",
])
S['boleh'] = dict(anim='pulse', flash={'v': 'p'}, art=[  # MEOW shout
 "v..............v",
 ".v..o.....o...v.",
 "....oo...oo.....",
 "v...ooooooo...v.",
 ".v.ooooooooo..v.",
 "..ookoooookoo...",
 "v.ooooopoooooo.v",
 ".v.ooRRRRRooo.v.",
 "...ooRrrrRoo....",
 "v...ooRRRoo...v.",
 ".v...ooooo...v..",
])
S['chair'] = dict(anim='bob', art=[  # cat in a box
 "................",
 "....o.....o.....",
 "....oo...oo.....",
 "....ooooooo.....",
 "...ookoooko.....",
 "...ooooopoo.....",
 "..tttttttttttt..",
 "..tBBBBBBBBBBt..",
 "..tttttttttttt..",
 "..tttttBtttttt..",
 "..tttttBtttttt..",
 "..tttttBtttttt..",
 "..tttttttttttt..",
], alt=[
 "................",
 "................",
 "................",
 "....o.....o.....",
 "....oo...oo.....",
 "....ooooooo.....",
 "..tttttttttttt..",
 "..tBBBBBBBBBBt..",
 "..tttttttttttt..",
 "..tttttBtttttt..",
 "..tttttBtttttt..",
 "..tttttBtttttt..",
 "..tttttttttttt..",
])
S['karaoke'] = dict(anim='bob', art=[  # yowl note
 "................",
 ".......vvvvvvv..",
 ".......vvvvvvv..",
 ".......v.....v..",
 ".......v.....v..",
 ".......v.....v..",
 ".......v.....v..",
 "....vvvv..vvvv..",
 "...vvvvv.vvvvv..",
 "...vvvv..vvvv...",
 "................",
 "..o.o...........",
 "..ooo...........",
 "..okk...........",
])
S['horn'] = dict(anim='swing', art=[  # tail whip
 "................",
 "..........OO....",
 ".........OooO...",
 "........Oo..O...",
 ".......Oo.......",
 "......Oo........",
 ".....Oo.........",
 "....Ooo.........",
 "...Ooo..........",
 "..Ooo...........",
 ".OoO............",
 ".oO.............",
])
S['goodmorning'] = dict(anim='bob', art=[  # cat polaroid
 "................",
 ".WWWWWWWWWWWWWW.",
 ".WccccccccccccW.",
 ".Wcco.ccco.cccW.",
 ".WccoooooooccW..",
 ".Wcookoookoo.cW.",
 ".WcooooooooocccW",
 ".WccoooooooccccW",
 ".WccccccccccccW.",
 ".WWWWWWWWWWWWWW.",
 ".WWWWWWWWWWWWWW.",
 ".WWWpWWWWWWWWWW.",
])
S['homework'] = dict(anim='shake', art=[  # falling cat, upside down
 "..o...o...o...o.",
 "..o...oo.oo...o.",
 "...oo.ooooo.oo..",
 "....oooooooooo..",
 ".....ooOoOooo...",
 ".....ooooooo....",
 "....ooooooooo...",
 "....oooopoooo...",
 "....ookoooko....",
 ".....ooooooo....",
 ".....oo...oo....",
 ".....o.....o....",
])
S['walao'] = dict(anim='spin', art=[  # tuna can
 "................",
 "....gggggggg....",
 "...gWWWWWWWWg...",
 "...gggggggggg...",
 "...CCCCCCCCCC...",
 "...CcccwwccccC..",
 "...CccwccwcccC..",
 "...CcwccccwccC..",
 "...CcccwwccccC..",
 "...CCCCCCCCCC...",
 "...gggggggggg...",
])
S['chalk'] = dict(anim='spin', art=[  # fish kibble
 "................",
 "................",
 "................",
 "................",
 "......bbbb.b....",
 ".....bbBbbbb....",
 ".....bkbbbbb....",
 "......bbbb.b....",
])

def main(out_png, out_gif):
    os.makedirs(out_png, exist_ok=True); os.makedirs(out_gif, exist_ok=True)
    for name, spec in S.items():
        fs = frames(spec)
        strip = Image.new('RGBA', (32 * 4, 32), (0,0,0,0))
        gif_frames = []
        for i, g in enumerate(fs):
            strip.paste(to_img(g, 2), (32 * i, 0))
            im = to_img(g, 4)
            bg = Image.new('RGBA', im.size, (0,0,0,0)); bg.alpha_composite(im)
            gif_frames.append(bg)
        strip.save(os.path.join(out_png, f'{name}.png'))
        # GIF with transparency
        pal_frames = []
        for f in gif_frames:
            alpha = f.split()[3]
            p = f.convert('RGB').convert('P', palette=Image.ADAPTIVE, colors=255)
            mask = Image.eval(alpha, lambda a: 255 if a <= 128 else 0)
            p.paste(255, mask)
            pal_frames.append(p)
        pal_frames[0].save(os.path.join(out_gif, f'{name}.gif'), save_all=True, append_images=pal_frames[1:], duration=140, loop=0, transparency=255, disposal=2)
    print(len(S), 'sprites')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
