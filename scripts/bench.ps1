# Measures a running server: writing speed on three requests and reading speed on a long text with five hidden codes.
# Start the server first (scripts\start.ps1), then in another window:
#   powershell -ExecutionPolicy Bypass -File scripts\bench.ps1
# Options: -Repeats 3   -LongTokens 30000 (about; 0 = no long text)   -Port 8081   -Label "16 layers" (title of the table)
# The table is also added to bench-results.md. The answers change at every run (temperature 1): code can vary by 10% or more between single runs.
param(
  [int]$Repeats = 3,
  [int]$LongTokens = 30000,
  [int]$Port = 8081,
  [string]$Label = ''
)
$ProgressPreference = 'SilentlyContinue'
$enc = New-Object System.Text.UTF8Encoding($false)
$inv = [System.Globalization.CultureInfo]::InvariantCulture
$repo = Split-Path $PSScriptRoot -Parent
$log = Join-Path $repo 'server.log'
$results = Join-Path $repo 'bench-results.md'
$base = 'http://127.0.0.1:' + $Port

function Num($v, [string]$format) { return ([double]$v).ToString($format, $inv) }

function Ask([string]$text, [int]$maxTokens, [string]$effort) {
  $body = @{ messages = @(@{ role = 'user'; content = $text }); max_tokens = $maxTokens; stream = $false; reasoning_effort = $effort; chat_template_kwargs = @{ reasoning_effort = $effort } } | ConvertTo-Json -Depth 8 -Compress
  $resp = Invoke-WebRequest -Uri ($base + '/v1/chat/completions') -Method Post -ContentType 'application/json; charset=utf-8' -Body ($enc.GetBytes($body)) -UseBasicParsing -TimeoutSec 7200
  $j = $enc.GetString($resp.RawContentStream.ToArray()) | ConvertFrom-Json
  # steps of the draft tree: last line that the server wrote about this request
  $steps = 0
  Start-Sleep -Milliseconds 700
  foreach ($row in @(Get-Content -LiteralPath $log -Tail 40 -ErrorAction SilentlyContinue)) { $v = [regex]::Match([string]$row, 'glimmer_verify steps=(\d+)'); if ($v.Success) { $steps = [int]$v.Groups[1].Value } }
  return @{ Text = [string]$j.choices[0].message.content; Timings = $j.timings; Steps = $steps }
}

try { $null = Invoke-WebRequest -Uri ($base + '/health') -UseBasicParsing -TimeoutSec 5 } catch { Write-Host ('No server on port {0}: start it with scripts\start.ps1.' -f $Port); exit 1 }

$requests = @(
  @{ Name = 'Code'; Effort = 'low'; Max = 1500; Text = 'Write a complete Python module that manages a priority task queue: a class with methods to add, remove, complete and search tasks, error handling, docstrings and a set of unittest tests. Write only the code.' },
  @{ Name = 'Prose'; Effort = 'low'; Max = 1500; Text = 'Explain in detail and in good order how a four-stroke internal combustion engine works. Write at least 700 words.' },
  @{ Name = 'Reasoning'; Effort = 'high'; Max = 8192; Text = 'Write a Python function that receives a list of integers and a number k and returns the length of the longest contiguous part whose sum is divisible by k, in O(n) time. Explain why it is correct, with negative numbers and an empty list too.' })
$table = @()
try {
  foreach ($q in $requests) {
    $speed = @(); $n = 0; $ms = 0.0; $steps = 0
    for ($k = 1; $k -le $Repeats; $k++) {
      $r = Ask $q.Text $q.Max $q.Effort
      $speed += [double]$r.Timings.predicted_per_second; $n += $r.Timings.predicted_n; $ms += $r.Timings.predicted_ms; $steps += $r.Steps
      Write-Host ('{0} {1}: {2} tokens at {3} tok/s' -f $q.Name, $k, $r.Timings.predicted_n, (Num $r.Timings.predicted_per_second 'F1'))
    }
    $perStep = '-'; $perTokens = '-'
    if ($steps -gt 0) { $perStep = Num ($ms / $steps) 'F1'; $perTokens = Num ($n / $steps) 'F2' }
    $s = $speed | Measure-Object -Average -Minimum -Maximum
    $table += ('| {0} | {1} | {2} - {3} | {4} | {5} |' -f $q.Name, (Num $s.Average 'F1'), (Num $s.Minimum 'F1'), (Num $s.Maximum 'F1'), $perStep, $perTokens)
  }
  $reading = ''
  if ($LongTokens -gt 0) {
    # lines of random words, different at every run so that nothing is taken from the memory of the server
    $rnd = New-Object System.Random
    $words = 'river table green window seven market paper silent bridge copper morning garden letter yellow engine winter forest simple number travel music island pocket silver planet corner bottle summer doctor mirror'.Split(' ')
    $lines = New-Object System.Collections.Generic.List[string]
    for ($i = 1; $i -le [int]($LongTokens / 15); $i++) { $lines.Add(('Line {0}: {1}.' -f $i, (@(1..9 | ForEach-Object { $words[$rnd.Next($words.Count)] }) -join ' '))) }
    $codes = @('A', 'B', 'C', 'D', 'E' | ForEach-Object { @{ Letter = $_; Code = [guid]::NewGuid().ToString('N').Substring(0, 16) } })
    for ($i = 4; $i -ge 0; $i--) { $lines.Insert([int]($lines.Count * (0.1 + 0.2 * $i)), ('Secret key {0}: {1}' -f $codes[$i].Letter, $codes[$i].Code)) }
    $r = Ask (($lines -join "`n") + "`n`nThe text above hides five lines that start with 'Secret key', followed by a letter from A to E and a code. List the five codes, one per line, as 'A: code'. Answer only with the five lines.") 4096 'low'
    $found = @($codes | Where-Object { $r.Text.Contains($_.Code) }).Count
    $reading = 'Reading: {0} tokens at {1} tok/s; hidden codes found: {2} of 5.' -f $r.Timings.prompt_n, (Num $r.Timings.prompt_per_second 'F0'), $found
    Write-Host $reading
  }
} catch { Write-Host ('ERROR: ' + $_.Exception.Message); exit 1 }
$title = Get-Date -Format 'yyyy-MM-dd HH:mm'
if ($Label) { $title += ', ' + $Label }
$out = @('', ('### ' + $title), '', '| Request | tok/s (average) | min - max | ms per step | tokens per step |', '|---|---|---|---|---|') + $table + @('', $reading)
[System.IO.File]::AppendAllText($results, (($out -join "`r`n") + "`r`n"), $enc)
Write-Host ($out -join "`n")
Write-Host ('Added to {0}' -f $results)
