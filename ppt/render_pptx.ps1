param(
    [Parameter(Mandatory=$true)][string]$PptxPath,
    [Parameter(Mandatory=$true)][string]$OutDir
)

$ErrorActionPreference = "Stop"
$fullPptx = (Resolve-Path $PptxPath).Path
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$fullOut = (Resolve-Path $OutDir).Path
$pdfPath = Join-Path $fullOut "deck_preview.pdf"

$ppt = $null
$pres = $null
try {
    $ppt = New-Object -ComObject PowerPoint.Application
    $pres = $ppt.Presentations.Open($fullPptx, $true, $false, $false)
    # 32 = ppSaveAsPDF
    $pres.SaveAs($pdfPath, 32)
    Write-Output "Exported PDF: $pdfPath"
}
finally {
    if ($pres -ne $null) {
        try { $pres.Close() } catch {}
        [System.Runtime.Interopservices.Marshal]::ReleaseComObject($pres) | Out-Null
    }
    if ($ppt -ne $null) {
        try { $ppt.Quit() } catch {}
        [System.Runtime.Interopservices.Marshal]::ReleaseComObject($ppt) | Out-Null
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
}

$py = @"
import fitz, os
pdf_path = r"$pdfPath"
out_dir = r"$fullOut"
doc = fitz.open(pdf_path)
for i, page in enumerate(doc, start=1):
    pix = page.get_pixmap(dpi=160)
    out_png = os.path.join(out_dir, f"slide_{i:02d}.png")
    pix.save(out_png)
print(f"Rendered {len(doc)} slide PNGs to {out_dir}")
"@
$py | python -
