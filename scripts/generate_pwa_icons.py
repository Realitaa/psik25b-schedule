"""Membuat semua ikon aplikasi dari satu gambar: blok jadwal dan garis waktu.

Ikon sengaja tanpa huruf karena nama aplikasi bisa diubah lewat NUXT_APP_NAME.
Jalankan dari folder proyek: python3 scripts/generate_pwa_icons.py (butuh Pillow)
"""
from PIL import Image, ImageDraw

BACKGROUND = "#2b3fd0"
LINE = "#ffffff"
RADIUS = 7

# x, y, lebar, tinggi, warna pada kanvas 32 x 32. Warna sama dengan --tape-* di main.css.
BLOCKS = [
    (5, 5, 6.5, 9, "#ffd84d"),
    (12.75, 9, 6.5, 17, "#ffa9c4"),
    (20.5, 21, 6.5, 6, "#8fd0ff"),
]
BLOCK_RADIUS = 1
LINE_Y = 17.5
LINE_WIDTH = 2
DOT_RADIUS = 2.5
LINE_START, LINE_END = 5, 28


def write_svg(path):
    blocks = "\n".join(
        f'  <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{BLOCK_RADIUS}" fill="{fill}" />'
        for x, y, w, h, fill in BLOCKS
    )
    with open(path, "w") as file:
        file.write(f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="{RADIUS}" fill="{BACKGROUND}" />
{blocks}
  <path d="M{LINE_START} {LINE_Y}H{LINE_END}" stroke="{BACKGROUND}" stroke-width="{LINE_WIDTH + 2}" />
  <path d="M{LINE_START} {LINE_Y}H{LINE_END}" stroke="{LINE}" stroke-width="{LINE_WIDTH}" stroke-linecap="round" />
  <circle cx="{LINE_START}" cy="{LINE_Y}" r="{DOT_RADIUS}" fill="{LINE}" />
</svg>
""")


def render(size, radius=RADIUS, content_scale=1.0):
    canvas = size * 4
    unit = canvas / 32
    image = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle([0, 0, canvas - 1, canvas - 1], radius=radius * unit, fill=BACKGROUND)

    def at(value):
        return (16 + (value - 16) * content_scale) * unit

    def rect(x0, y0, x1, y1, corner, fill):
        draw.rounded_rectangle(
            [at(x0), at(y0), at(x1) - 1, at(y1) - 1], radius=corner * content_scale * unit, fill=fill
        )

    for x, y, w, h, fill in BLOCKS:
        rect(x, y, x + w, y + h, BLOCK_RADIUS, fill)

    half = LINE_WIDTH / 2
    rect(LINE_START, LINE_Y - half - 1, LINE_END, LINE_Y + half + 1, 0, BACKGROUND)
    rect(LINE_START - half, LINE_Y - half, LINE_END + half, LINE_Y + half, half, LINE)
    rect(LINE_START - DOT_RADIUS, LINE_Y - DOT_RADIUS, LINE_START + DOT_RADIUS, LINE_Y + DOT_RADIUS, DOT_RADIUS, LINE)

    return image.resize((size, size), Image.Resampling.LANCZOS)


write_svg("public/favicon.svg")
render(192).save("public/pwa-192x192.png")
render(512).save("public/pwa-512x512.png")
# iOS dan Android memotong sudutnya sendiri; Android hanya menjamin 80% bagian tengah.
render(180, radius=0).save("public/apple-touch-icon.png")
render(512, radius=0, content_scale=0.8).save("public/maskable-icon-512x512.png")
render(48).save("public/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
