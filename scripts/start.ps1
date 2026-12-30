# Starts Muse Glimmer 1.5 30B INT4 with glimmer-turbo on two NVIDIA cards. Ctrl+C stops the server.
# The first layers run on one card; the last layers, the output and the drafter on the other, the "main" card (normally the newer one).
#   powershell -ExecutionPolicy Bypass -File scripts\start.ps1                             window 256K, text only
#   powershell -ExecutionPolicy Bypass -File scripts\start.ps1 -Context 524288 -Images     window 512K, with pictures
# The default split was measured on a 16 GB card + a 12 GB main card with a desktop on it. For other cards see docs\configuration.md.
# Options:
#   -Split 33,20             layers on the first card, layers on the main card + 1 (the output counts as one): the sum is always 53
#   -MainGpu "4070"          main card: part of its name, or CUDA0 / CUDA1. Default: the newest architecture
#   -FirstGpu "RTX 5000"     the other card, needed only with more than two cards
#   -Context 262144          window in tokens (up to 1048576, if it fits)
#   -Images                  reads pictures; their reader runs on the first card.  -ImageMode safe: cautious settings of the Turing port's authors
#   -Nodes 16                largest draft tree: 8, 16, 24 or 32          -Blocks 1024/256   reading blocks (batch/ubatch)
#   -Pipeline                turns pipeline parallelism on again          -KeepFree 2000     MiB to leave free on the main card (only for the warning)
#   -Port 8081  -ModelDir D:\Models  -Server D:\bin\llama-server.exe  -ShowOnly (writes the command without starting it)
param(
  [string[]]$Split = @(),
  [string]$MainGpu = '',
  [string]$FirstGpu = '',
  [int]$Context = 262144,
  [switch]$Images,
  [ValidateSet('fast', 'safe')][string]$ImageMode = 'fast',
  [int]$Nodes = 16,
  [string]$Blocks = '1024/256',
  [switch]$Pipeline,
  [int]$KeepFree = 2000,
  [int]$Port = 8081,
  [string]$ModelDir = '',
  [string]$Server = '',
  [switch]$ShowOnly
)
$repo = Split-Path $PSScriptRoot -Parent
if (-not $ModelDir) { $ModelDir = Join-Path $repo 'models' }
if (-not $Server) { $Server = Join-Path (Join-Path $repo 'bin') 'llama-server.exe' }
$model = Join-Path $ModelDir 'Muse-Glimmer-1.5-30B-INT4-Q4_K.gguf'
$drafter = Join-Path $ModelDir 'dflash-Muse-Glimmer-1.5-30B-INT4-Q4_K.gguf'
$mmproj = Join-Path $ModelDir 'mmproj-Muse-Glimmer-1.5-30B-Q8_0.gguf'
$log = Join-Path $repo 'server.log'
$nvsmi = Join-Path $env:SystemRoot 'System32\nvidia-smi.exe'

function Stop-With([string]$text) { Write-Host $text; exit 1 }

if (-not (Test-Path -LiteralPath $Server)) { Stop-With ('Not found: {0}. Run scripts\build.ps1 first.' -f $Server) }
foreach ($f in @($model, $drafter)) { if (-not (Test-Path -LiteralPath $f)) { Stop-With ('Not found: {0}. Run scripts\get-models.ps1 first.' -f $f) } }
if ($Images -and -not (Test-Path -LiteralPath $mmproj)) { Stop-With ('Not found: {0}. Run scripts\get-models.ps1 -Images first.' -f $mmproj) }
if ($Blocks -notmatch '^\d+/\d+$') { Stop-With 'Write -Blocks as batch/ubatch, for example 1024/256.' }
if (@(8, 16, 24, 32) -notcontains $Nodes) { Stop-With '-Nodes accepts 8, 16, 24 and 32.' }

# The two cards. llama.cpp and nvidia-smi can list them in a different order: they are matched by name.
$caps = @{}
foreach ($row in @(& $nvsmi '--query-gpu=name,compute_cap' '--format=csv,noheader' 2>$null)) { $p = ([string]$row).Split(','); if ($p.Count -eq 2) { $caps[$p[0].Trim()] = [double]::Parse($p[1].Trim(), [System.Globalization.CultureInfo]::InvariantCulture) } }
$cards = @()
foreach ($row in @(& $Server --list-devices 2>$null)) {
  $m = [regex]::Match([string]$row, '^\s*(CUDA\d+): (.+) \((\d+) MiB, (\d+) MiB free\)')
  if ($m.Success) { $cards += [pscustomobject]@{ Id = $m.Groups[1].Value; Name = $m.Groups[2].Value; Total = [int]$m.Groups[3].Value; Free = [int]$m.Groups[4].Value; Cap = [double]$caps[$m.Groups[2].Value] } }
}
if ($cards.Count -lt 2) { Stop-With ('Two NVIDIA cards are needed, found {0}. With one card use the original project: https://github.com/NevermindNilas/glimmer-turbo' -f $cards.Count) }
function Find-Card([string]$text) { return @($cards | Where-Object { $_.Id -eq $text -or $_.Name.ToLower().Contains($text.ToLower()) }) }
if ($MainGpu) {
  $found = @(Find-Card $MainGpu)
  if ($found.Count -ne 1) { Stop-With ('-MainGpu "{0}" matches {1} cards. Cards: {2}' -f $MainGpu, $found.Count, (@($cards | ForEach-Object { $_.Id + ' ' + $_.Name }) -join '; ')) }
  $main = $found[0]
} else { $main = @($cards | Sort-Object @{ Expression = 'Cap'; Descending = $true }, @{ Expression = 'Id'; Descending = $false })[0] }
$others = @($cards | Where-Object { $_.Id -ne $main.Id })
if ($FirstGpu) { $others = @(Find-Card $FirstGpu | Where-Object { $_.Id -ne $main.Id }) }
if ($others.Count -ne 1) { Stop-With ('Choose the other card with -FirstGpu. Cards: {0}' -f (@($cards | ForEach-Object { $_.Id + ' ' + $_.Name }) -join '; ')) }
$first = $others[0]

$Split = @($Split | ForEach-Object { $_ -split '[,\s]+' } | Where-Object { $_ })
$given = $Split.Count -gt 0
if (-not $given) { if ($Context -gt 262144) { $Split = @('36', '17') } else { $Split = @('33', '20') } }
if ($Split.Count -ne 2 -or @($Split | Where-Object { $_ -notmatch '^\d+$' }).Count -gt 0 -or ([int]$Split[0] + [int]$Split[1]) -ne 53 -or [int]$Split[0] -lt 1 -or [int]$Split[1] -lt 2) { Stop-With 'Write -Split as two numbers that add up to 53, for example 33,20.' }

# Memory estimate in MiB, from measurements on Windows with one conversation, a q8_0 cache and blocks 1024/256: 240 for each layer; 136 more
# for each 256K of window in the layers that keep all of it (3, 7, 11 ... 51); drafter, output and buffers on the main card; picture reader on the first.
function Memory-Need([int]$onFirst) {
  $wide = 136.0 * $Context / 262144
  $wideFirst = @(0..51 | Where-Object { $_ % 4 -eq 3 -and $_ -lt $onFirst }).Count
  $needFirst = $onFirst * 240 + $wideFirst * $wide + 280
  if ($Images) { $needFirst += 2300 }
  return @([int]$needFirst, [int]((52 - $onFirst) * 240 + (13 - $wideFirst) * $wide + 3250))
}
$need = Memory-Need ([int]$Split[0])
Write-Host ('First card: {0} ({1}), {2} layers{3}: about {4} MiB of {5} free' -f $first.Name, $first.Id, $Split[0], $(if ($Images) { ' and picture reader' } else { '' }), $need[0], $first.Free)
Write-Host ('Main card:  {0} ({1}), {2} layers, output and drafter: about {3} MiB of {4} free' -f $main.Name, $main.Id, ([int]$Split[1] - 1), $need[1], $main.Free)
if ($need[0] -gt $first.Free - 500 -or $need[1] -gt $main.Free - $KeepFree) {
  $best = 0
  foreach ($k in 1..51) { $n = Memory-Need $k; if ($n[0] -le $first.Free - 500 -and $n[1] -le $main.Free - $KeepFree) { $best = $k; break } }
  if ($best -gt 0) { Write-Host ('This leaves less than {0} MiB free on the main card or 500 on the first. Estimated split that fits: -Split {1},{2}' -f $KeepFree, $best, (53 - $best)) }
  else { Write-Host ('No split leaves {0} MiB free on the main card and 500 on the first: use a smaller -Context, leave out -Images or lower -KeepFree.' -f $KeepFree) }
}

# Settings that glimmer-turbo reads from the environment (values of its authors for Turing cards)
$settings = [ordered]@{
  LLAMA_Q4U = '1'                                # packs the 4-bit weights for the INT4 tensor cores
  GGML_CUDA_U4_BITS = '12'                       # precision of the intermediate values while writing
  SPEC_TREE_N = [string]$Nodes                   # largest draft tree
  SPEC_TREE_TOTAL = '32'
  SPEC_TREE_SFX = '1'                            # also proposes the continuation of an earlier identical passage
  SPEC_TREE_GROW = '0.01,0.5,0.8,0.1'            # when a tree grows by 8 more tokens
  GLIMMER_MASK_FREE = '1'
  GLIMMER_PREFILL_MIN = '128'
  GLIMMER_PREFILL_MODE = '8'
  GLIMMER_ATTN_W8 = '1'
  GLIMMER_KV_TILE = '1'
  GLIMMER_SWA_PERIODIC = '1'
}
if ($Images -and $ImageMode -eq 'safe') { $settings.GLIMMER_PREFILL_MODE = 'legacy'; $settings.GLIMMER_ATTN_W8 = '0'; $settings.GLIMMER_KV_TILE = '0'; $settings.GLIMMER_SWA_PERIODIC = '0' }

$a = @('-m', $model, '-md', $drafter, '-dev', ($first.Id + ',' + $main.Id), '-sm', 'layer', '-ts', ($Split -join ','), '-devd', $main.Id,
  '-ngl', '99', '-ngld', '99', '--fit', 'off', '-fa', 'on', '-c', [string]$Context, '-np', '1', '-ctk', 'q8_0', '-ctv', 'q8_0',
  '-b', $Blocks.Split('/')[0], '-ub', $Blocks.Split('/')[1], '--spec-type', 'draft-dflash2', '--spec-draft-n-max', '15')
if ($Images) { $a += @('--mmproj', $mmproj, '-mmdev', $first.Id) } else { $a += '--no-mmproj' }
# An override for a tensor that does not exist: it moves nothing, but llama.cpp then turns off pipeline parallelism, and reading is 16-21% faster
if (-not $Pipeline) { $a += @('-ot', 'no_such_tensor=CPU') }
$a += @('--temp', '1.0', '--top-p', '0.95', '--top-k', '64', '--min-p', '0.0', '--jinja', '--port', [string]$Port, '--log-file', $log)

if ($ShowOnly) {
  Write-Host ''
  foreach ($k in $settings.Keys) { Write-Host ("`$env:{0} = '{1}'" -f $k, $settings[$k]) }
  Write-Host ('& "{0}" {1}' -f $Server, (@($a | ForEach-Object { if ($_ -match '[\s,=]') { '"' + $_ + '"' } else { $_ } }) -join ' '))
  exit 0
}
foreach ($k in $settings.Keys) { Set-Item -Path ('Env:' + $k) -Value $settings[$k] }
Write-Host ('Window {0} tokens. API: http://localhost:{1}/v1   Log: {2}' -f $Context, $Port, $log)
& $Server @a
exit $LASTEXITCODE
