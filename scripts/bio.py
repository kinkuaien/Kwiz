"""Render personal study copies locally. Pass the directory containing the three originals."""
import pymupdf as pdf
from pathlib import Path
import sys
out=Path('dist/Bio/pages')
out.mkdir(parents=True,exist_ok=True)
for i,(name,count) in enumerate([
 ('notes.pdf',289),('questions.pdf',175),
 ('answers.pdf',340)]):
 with pdf.open(Path(sys.argv[1])/name) as doc:
  assert len(doc)==count
  for page in doc:
   scale=1540/page.rect.width
   page.get_pixmap(matrix=pdf.Matrix(scale,scale)).save(out/f'{i}-{page.number+1}.jpg',jpg_quality=87)
  print(name,count,flush=True)
