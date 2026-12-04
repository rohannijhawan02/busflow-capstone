param(
    [switch]$Density,
    [switch]$Replay,
    [switch]$ExportVideo
)

$ErrorActionPreference = 'Stop'
$workspacePath = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $workspacePath
try {
    $env:OMP_NUM_THREADS = '4'
    $env:MKL_NUM_THREADS = '4'
    $runStamp = Get-Date -Format 'yyyyMMdd_HHmmss'
    $runPrefix = "review/investigation/review_$runStamp"
    $profilePath = if ($Density) { 'review/investigation/v6_density_temporal.toml' } else { 'review/investigation/bus_416.toml' }
    $runArguments = @('-u', '-m', 'bus_counter.cli', 'run',
        '--source', 'CameraModule/video5.mp4',
        '--model', 'models/head_detector_candidate_v6.pt',
        '--config', $profilePath,
        '--show', '--hold-at-end', '--lock-counting', '--no-realtime',
        '--events-csv', "${runPrefix}_events.csv")
    if ($Density) {
        $runArguments += @('--density-model', 'models/density_candidate_neck_letterbox.pt')
    }
    if ($Replay) {
        $runArguments += @('--replay-detections', 'review/investigation/v6_final_bus_detections.jsonl')
    }
    if ($ExportVideo) {
        $runArguments += @('--output-video', "${runPrefix}.mp4")
    }
    Write-Host 'V6 candidate review. Counting settings are locked. Space: pause; H: density; Q/Esc: close.'
    if ($Replay) { Write-Host 'Using saved detections; density (if requested) still runs on RGB.' }
    & python @runArguments
    if ($LASTEXITCODE -ne 0) { throw "Bus review exited with code $LASTEXITCODE" }
}
finally {
    Pop-Location
}
