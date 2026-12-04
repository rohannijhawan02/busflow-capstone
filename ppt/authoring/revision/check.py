from lxml import etree as E
from zipfile import ZipFile
from pathlib import Path
import re
import time
import pymupdf
import win32com.client
p=Path(__file__).parent
P='{http://schemas.openxmlformats.org/presentationml/2006/main}'
A='{http://schemas.openxmlformats.org/drawingml/2006/main}'
deck=p/'release'
n=19
with ZipFile(deck/'final-static.pptx') as x,ZipFile(deck/'validated-animated.pptx') as y:
 assert x.testzip() is None and y.testzip() is None
 assert x.namelist()==y.namelist()
 assert len([s for s in x.namelist() if re.fullmatch(r'ppt/slides/slide\d+.xml',s)])==n
 assert any(s.startswith('ppt/embeddings/') and s.endswith('.xlsx') for s in x.namelist())
 ticks=[]; effects=[]
 for i in range(1,n+1):
  name=f'ppt/slides/slide{i}.xml'; a,b=[E.fromstring(z.read(name)) for z in (x,y)]
  assert a.find(P+'transition') is None and a.find(P+'timing') is None and b.find(P+'transition') is not None
  assert [k.text for k in a.iter(A+'t')]==[k.text for k in b.iter(A+'t')]
  assert {v.get('spid') for v in b.iter(P+'spTgt')}<={v.get('id') for v in b.iter(P+'cNvPr')}
  effects.append(len(list(b.iter(P+'animEffect'))))
  if i in (5,7): assert list(a.iter(A+'tbl'))
  notes=E.fromstring(x.read(f'ppt/notesSlides/notesSlide{i}.xml'))
  m=re.search(r'Suggested pacing (\d+):(\d+)', ' '.join(v.text or '' for v in notes.iter(A+'t')))
  if m:ticks.append(int(m[1])*60+int(m[2]))
 assert len(ticks)==18 and sum(ticks)==700
 print('Native entrance effects',effects,'rehearsal seconds',sum(ticks))
with pymupdf.open(p/'static.pdf') as a,pymupdf.open(p/'animated.pdf') as b:
 assert len(a)==len(b)==19
 for i,(s,t) in enumerate(zip(a,b),1):
  assert s.get_pixmap().samples==t.get_pixmap().samples, i
  for block in s.get_text('dict')['blocks']:
   for line in block.get('lines',[]):
    assert s.rect.contains(pymupdf.Rect(line['bbox'])),(i,line['bbox'])
  if i in (8,12,14,18):s.get_pixmap(matrix=pymupdf.Matrix(1.18,1.18)).save(p/f'final-{i}.png')
print('All 19 rendered pages agree. All text lines are inside the slides.')
app=win32com.client.Dispatch('PowerPoint.Application')
pres=app.Presentations.Open(str((deck/'validated-animated.pptx').resolve()),True,False,False)
window=None
try:
 settings=pres.SlideShowSettings
 settings.ShowType=2
 settings.ShowWithAnimation=True
 settings.StartingSlide=8; settings.EndingSlide=8; settings.RangeType=2
 window=settings.Run()
 view=window.View
 assert view.Slide.SlideIndex==8
 time.sleep(2)
 count=view.GetClickCount()
 assert count>=2,count
 view.GotoClick(1)
 time.sleep(0.6)
 assert view.GetClickIndex()==1
 view.GotoClick(2)
 time.sleep(0.6)
 assert view.GetClickIndex()==2
 print('PowerPoint played the architecture slide and advanced both native click builds.')
finally:
 if window is not None:window.View.Exit()
 if any(q.FullName==str((deck/'validated-animated.pptx').resolve()) for q in app.Presentations):pres.Close()
