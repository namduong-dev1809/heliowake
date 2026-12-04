# Builds a judge-like contact sheet: cover fitted in 768x480, the other shots small beneath it.
import sys
from PIL import Image
shots = sys.argv[1:-1]; out = sys.argv[-1]
cover = Image.open(shots[0]).convert('RGB'); cover.thumbnail((768, 480))
thumbs = [Image.open(p).convert('RGB') for p in shots[1:]]
for t in thumbs: t.thumbnail((250, 160))
th = max(t.height for t in thumbs)
sheet = Image.new('RGB', (768, cover.height + th + 6), (20, 20, 20))
sheet.paste(cover, (0, 0))
for i, t in enumerate(thumbs): sheet.paste(t, (i * 259, cover.height + 6))
sheet.save(out, quality=88)
print(out, sheet.size)
