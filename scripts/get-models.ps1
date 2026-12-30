# Downloads the model files from Hugging Face to the "models" folder and checks each SHA-256. Run it again to continue an interrupted download.
#   powershell -ExecutionPolicy Bypass -File scripts\get-models.ps1              model and drafter, 17.6 GB
#   powershell -ExecutionPolicy Bypass -File scripts\get-models.ps1 -Images      also the picture reader, 2.1 GB more
# Option: -ModelDir D:\Models (another folder; give the same one to start.ps1)
param(
  [switch]$Images,
  [string]$ModelDir = ''
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
if (-not $ModelDir) { $ModelDir = Join-Path (Split-Path $PSScriptRoot -Parent) 'models' }
$curl = Join-Path $env:SystemRoot 'System32\curl.exe'
$meta = 'https://huggingface.co/meta-models/Muse-Glimmer-1.5-30B-GGUF/resolve/916bf4e6737f6e99751310a7d4c569f21da516aa/'
$files = @(
  @{ Name = 'Muse-Glimmer-1.5-30B-INT4-Q4_K.gguf'; Url = $meta; Size = 15686273440; Sha = 'ded20b3bb3e98b9872a53e6e4c59b4b2e4c77d793c9559ac5c534d415addeb91' },
  @{ Name = 'dflash-Muse-Glimmer-1.5-30B-INT4-Q4_K.gguf'; Url = $meta; Size = 1883980192; Sha = 'f60ab6dee1087d830cea161e8b9aa0190fe4e1dd857a78caa892aa2664f461d2' })
if ($Images) { $files += @{ Name = 'mmproj-Muse-Glimmer-1.5-30B-Q8_0.gguf'; Url = 'https://huggingface.co/unsloth/Muse-Glimmer-1.5-30B-GGUF/resolve/main/'; Size = 2055298080; Sha = 'c4710bf65bd1434e801932207a8912944b0b00153c748949fd76b266f7e5eb48' } }
try {
  if (-not (Test-Path -LiteralPath $curl)) { throw ('Not found: {0}' -f $curl) }
  if (-not (Test-Path -LiteralPath $ModelDir)) { $null = New-Item -ItemType Directory -Path $ModelDir }
  foreach ($f in $files) {
    $dest = Join-Path $ModelDir $f.Name
    $part = $dest + '.part'
    if (-not (Test-Path -LiteralPath $dest)) {
      Write-Host ('{0}: downloading {1:N1} GB...' -f $f.Name, ($f.Size / 1e9))
      if (-not (Test-Path -LiteralPath $part) -or (Get-Item -LiteralPath $part).Length -lt $f.Size) {
        & $curl -L --fail --retry 5 --retry-delay 5 -C - -o $part ($f.Url + $f.Name)
        if ($LASTEXITCODE -ne 0) { throw ('Download stopped (curl, code {0}). Run the script again to continue.' -f $LASTEXITCODE) }
      }
      Write-Host ('{0}: checking...' -f $f.Name)
      if ((Get-FileHash -LiteralPath $part -Algorithm SHA256).Hash.ToLower() -ne $f.Sha) { throw ('{0} is not the expected file (wrong SHA-256). Delete it and run the script again.' -f $part) }
      Move-Item -LiteralPath $part -Destination $dest
    } elseif ((Get-Item -LiteralPath $dest).Length -ne $f.Size) { throw ('{0} has the wrong size. Move it away and run the script again.' -f $dest) }
    Write-Host ('{0}: ready.' -f $f.Name)
  }
  Write-Host 'Next: scripts\start.ps1'
} catch {
  Write-Host ('ERROR: ' + $_.Exception.Message)
  exit 1
}
