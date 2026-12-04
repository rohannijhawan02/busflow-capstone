import hashlib
import sys
from pathlib import Path
from zipfile import ZipFile
import re
from lxml import etree
import pymupdf

base, motion, pdf_base, pdf_motion = map(Path, sys.argv[1:])
P = "{http://schemas.openxmlformats.org/presentationml/2006/main}"
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
slides = [f"ppt/slides/slide{i}.xml" for i in range(1, 19)]
def digest(data):
    return hashlib.sha256(data).hexdigest()

with ZipFile(base) as a, ZipFile(motion) as b:
    for artifact in (a,b):
        assert artifact.testzip() is None
        assert len([n for n in artifact.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml",n)])==18
        assert len([n for n in artifact.namelist() if re.fullmatch(r"ppt/notesSlides/notesSlide\d+\.xml",n)])==18
        assert not any(n.endswith((".mp4",".gif",".webm")) for n in artifact.namelist())
    assert set(a.namelist())==set(b.namelist())
    assert not [n for n in a.namelist() if n not in slides and digest(a.read(n))!=digest(b.read(n))]
    total_effects=0
    animated_count=0
    for n in slides:
        x,y=[etree.fromstring(z.read(n)) for z in (a,b)]
        assert x.find(P+"transition") is None and x.find(P+"timing") is None
        assert y.find(P+"transition") is not None
        assert [v.text for v in x.iter(A+"t")]==[v.text for v in y.iter(A+"t")]
        ids={node.get("id") for node in y.iter(P+"cNvPr")}
        targets=[node.get("spid") for node in y.iter(P+"spTgt")]
        assert set(targets)<=ids
        timing=y.find(P+"timing")
        if timing is not None:
            animated_count+=1
            total_effects+=len(list(timing.iter(P+"animEffect")))
    assert animated_count>=12 and total_effects>50
    assert etree.fromstring(a.read(slides[4])).find(".//"+A+"tbl") is not None
    assert any(n.startswith("ppt/embeddings/") and n.endswith(".xlsx") for n in a.namelist())
    print(f"Verified both 18-slide packages. Static deck has no transitions or animation. Animated deck has 18 transitions and {total_effects} native entrance effects on {animated_count} slides.")
with pymupdf.open(pdf_base) as x,pymupdf.open(pdf_motion) as y:
    assert len(x)==len(y)==18
    assert [p.get_text() for p in x]==[p.get_text() for p in y]
    for i,(p,q) in enumerate(zip(x,y),1):
        assert p.get_pixmap().samples==q.get_pixmap().samples, f"Render differs on slide {i}"
    print("All 18 PowerPoint-rendered slides match visually between the two editions.")
