import sys
from pathlib import Path
import win32com.client

source = Path(sys.argv[1]).resolve()
destination = Path(sys.argv[2]).resolve()
app=win32com.client.Dispatch('PowerPoint.Application')
pres=app.Presentations.Open(str(source), True, False, False)
try:
    pres.SaveAs(str(destination),32)
    print('PowerPoint rendered', pres.Slides.Count, 'slides')
finally:
    pres.Close()
