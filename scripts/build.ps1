# Builds llama-server with the glimmer-turbo changes for Muse Glimmer 1.5 INT4, for all the architectures of the NVIDIA cards in this PC
# (for example Turing sm_75 + Ada sm_89) in one program. Nothing is installed: everything stays in the "work" and "bin" folders of this repository.
#   powershell -ExecutionPolicy Bypass -File scripts\build.ps1
#   1. finds Visual Studio 2022 or newer (C++ compiler, CMake, Ninja), the Windows SDK and git
#   2. downloads the llama.cpp source from GitHub (42 MB) and NVIDIA's CUDA 13.5 compiler packages from PyPI (492 MB), checks each SHA-256
#   3. applies the patches in "patches" and checks the SHA-256 of every changed file
#   4. compiles (log: work\build.log) and puts the finished program in "bin"
# Run the same command again after an error or Ctrl+C: it goes on from where it stopped.
# Options: -Arch 75,89 (compute capabilities without the dot; default: the cards found by nvidia-smi)
#          -Jobs 12 (files compiled at the same time)   -Fresh (start again from clean sources)   -CheckOnly (only looks for the tools)
#          -Clean (after a good build: deletes the work folder's sources, tools and downloads, keeps bin)
#          -Work D:\gt (another work folder: use a short path without spaces)
param(
  [string[]]$Arch = @(),
  [int]$Jobs = 0,
  [switch]$Fresh,
  [switch]$CheckOnly,
  [switch]$Clean,
  [string]$Work = ''
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$repo = Split-Path $PSScriptRoot -Parent
if (-not $Work) { $Work = Join-Path $repo 'work' }
$root = $Work.TrimEnd('\')
$patches = Join-Path $repo 'patches'
$manifest = Join-Path $patches 'expected.sha256'
$downloads = Join-Path $root 'downloads'
$cuda = Join-Path $root 'cuda'
$src = Join-Path $root 'src'
$build = Join-Path $root 'build'
$bin = Join-Path $repo 'bin'
$tmp = Join-Path $root 'tmp'
$log = Join-Path $root 'build.log'
$curl = Join-Path $env:SystemRoot 'System32\curl.exe'
$tar = Join-Path $env:SystemRoot 'System32\tar.exe'
$pypi = 'https://files.pythonhosted.org/packages/'
$source = @{ Name = 'llama.cpp-e922afc.tar.gz'; Url = 'https://github.com/ggml-org/llama.cpp/archive/e922afc6eaafefa3aafe1ef5a806643171b46841.tar.gz'; Sha = 'f49fc1fd6fb450aa0e2bb1cfdf26530606913c2cd7f6228a3816d499f228ea89' }
$packages = @(
  @{ Name = 'nvidia_cuda_nvcc-13.5.79.post1-py3-none-win_amd64.whl'; Path = 'ae/88/242fd4ba91f379c402fc6d313eacdf21f334570b867ddb922aabf1e45208/'; Sha = 'bfde1483424e7c780b95978910f40bfdc42293131d9e6110289cea1350384b51' },
  @{ Name = 'nvidia_nvvm-13.5.79-py3-none-win_amd64.whl'; Path = '92/34/750c30f4bc3f430cea08e73a38fc258ff63686ca67f87613d4c095782923/'; Sha = '2d523af482f9ca30ebb5445be83139cd81a7c4eb318fb3e14d68a04f37d4dd84' },
  @{ Name = 'nvidia_cuda_crt-13.5.79-py3-none-win_amd64.whl'; Path = '97/db/bc63264d481b7e4c61efd44a26ef2a719e058f7b26b30fece6462de4b936/'; Sha = '15ad3405784bd9aa7bd29cffc043a50de6a10da70c82018007ed703f5b8dce1f' },
  @{ Name = 'nvidia_cuda_runtime-13.5.76-py3-none-win_amd64.whl'; Path = '37/8c/a1a67a5279c74ee8c81645b7525f20fe9a7470015d5af6c6a0146a9b6977/'; Sha = '424d690b162ede9cfca058fb9f48a195d34cd67a424040a75fceb467b5caf9c8' },
  @{ Name = 'nvidia_cuda_cccl-13.3.5.0.6-py3-none-win_amd64.whl'; Path = '6e/36/cda28cc973cc31c710d83256cc5b225922a04e3a361fa1a19c166206f805/'; Sha = '6e1f96b71d582171cebd9ae1d7ffbfc726e112a0a41aef77b9ead500aad7e0a2' },
  @{ Name = 'nvidia_nvml_dev-13.5.79-py3-none-win_amd64.whl'; Path = '3c/50/479cfeb4ecc08e259b199a851051753826b88b816cfb9dae364184642df7/'; Sha = 'a65a84633cefde775cc5055234c450b78460f7f5762ad8f41c96cd731dda5b96' },
  @{ Name = 'nvidia_cublas-13.11.0.59-py3-none-win_amd64.whl'; Path = 'a9/c8/1cffcc871945b15f841dc38b0667cc9c47581e355765f6a334e5718bdf5f/'; Sha = 'd588500dea1bbb55139862456cfb9d869c984ffd408a28f04351a47f19eec3b0' }
)

function Sha256([string]$path) { return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLower() }

function New-Folder([string]$path) { if (-not (Test-Path -LiteralPath $path)) { $null = New-Item -ItemType Directory -Path $path } }

# Deletes one of the folders that this script creates inside the work folder, never anything else.
function Remove-Own([string]$path) {
  if ((Split-Path $path -Parent) -ne $root) { throw ('Not a folder of this script: {0}' -f $path) }
  if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Recurse -Force }
}

function Get-Checked([string]$url, [string]$dest, [string]$sha) {
  $name = Split-Path $dest -Leaf
  if ((Test-Path -LiteralPath $dest) -and (Sha256 $dest) -eq $sha) { Write-Host ('  {0}: already here, verified.' -f $name); return }
  Write-Host ('  Downloading {0}...' -f $name)
  & $curl -sS -L --fail --retry 5 --retry-delay 5 -o ($dest + '.dl') $url
  if ($LASTEXITCODE -ne 0) { throw ('Download failed (curl, code {0}): {1}' -f $LASTEXITCODE, $url) }
  $got = Sha256 ($dest + '.dl')
  if ($got -ne $sha) { throw ('{0}: SHA-256 is {1} instead of {2}. The file will not be used.' -f $name, $got, $sha) }
  Move-Item -LiteralPath ($dest + '.dl') -Destination $dest -Force
}

function Expand-To([string]$archive, [string]$folder, [int]$strip) {
  $a = @('-xf', $archive, '-C', $folder)
  if ($strip -gt 0) { $a += @('--strip-components', [string]$strip) }
  & $tar @a
  if ($LASTEXITCODE -ne 0) { throw ('Extraction failed (tar, code {0}): {1}' -f $LASTEXITCODE, $archive) }
}

function Find-VisualStudio {
  $list = @()
  $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
  if (Test-Path -LiteralPath $vswhere) { $list += @(& $vswhere -products * -sort -property installationPath) }
  foreach ($y in '2022', '18') { foreach ($e in 'BuildTools', 'Community', 'Professional', 'Enterprise') { $list += (Join-Path $env:ProgramFiles ('Microsoft Visual Studio\{0}\{1}' -f $y, $e)) ; $list += (Join-Path ${env:ProgramFiles(x86)} ('Microsoft Visual Studio\{0}\{1}' -f $y, $e)) } }
  foreach ($p in $list) {
    if (-not $p) { continue }
    $vars = Join-Path $p 'VC\Auxiliary\Build\vcvars64.bat'
    $cl = @(Get-ChildItem -Path (Join-Path $p 'VC\Tools\MSVC\*\bin\Hostx64\x64\cl.exe') -ErrorAction SilentlyContinue | Sort-Object FullName)
    if (-not (Test-Path -LiteralPath $vars) -or $cl.Count -eq 0) { continue }
    $cmake = Join-Path $p 'Common7\IDE\CommonExtensions\Microsoft\CMake\CMake\bin\cmake.exe'
    $ninja = Join-Path $p 'Common7\IDE\CommonExtensions\Microsoft\CMake\Ninja\ninja.exe'
    if (-not (Test-Path -LiteralPath $cmake)) { $c = Get-Command cmake.exe -ErrorAction SilentlyContinue; if ($c) { $cmake = $c.Source } else { $cmake = '' } }
    if (-not (Test-Path -LiteralPath $ninja)) { $c = Get-Command ninja.exe -ErrorAction SilentlyContinue; if ($c) { $ninja = $c.Source } else { $ninja = '' } }
    if (-not $cmake -or -not $ninja) { continue }
    $version = Split-Path (Split-Path (Split-Path (Split-Path (Split-Path $cl[$cl.Count - 1].FullName -Parent) -Parent) -Parent) -Parent) -Leaf
    return @{ Path = $p; Vars = $vars; CMake = $cmake; Ninja = $ninja; Version = $version }
  }
  return $null
}

# git from the PATH or the one inside Visual Studio
function Find-Git([string]$visualStudio) {
  $c = Get-Command git.exe -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  $g = Join-Path $visualStudio 'Common7\IDE\CommonExtensions\Microsoft\TeamFoundation\Team Explorer\Git\cmd\git.exe'
  if (Test-Path -LiteralPath $g) { return $g }
  return ''
}

# Architectures of the cards: 7.5 -> 75
function Find-Arch {
  $nvsmi = Join-Path $env:SystemRoot 'System32\nvidia-smi.exe'
  if (-not (Test-Path -LiteralPath $nvsmi)) { return @() }
  return @(& $nvsmi '--query-gpu=compute_cap' '--format=csv,noheader' 2>$null | ForEach-Object { ([string]$_).Trim() -replace '\.', '' } | Where-Object { $_ -match '^\d+$' } | Sort-Object { [int]$_ } -Unique)
}

try {
  Write-Host '1. Tools'
  foreach ($f in @($curl, $tar, $manifest)) { if (-not (Test-Path -LiteralPath $f)) { throw ('Not found: {0}' -f $f) } }
  if ($root -match '\s') { throw ('The work folder has spaces in its path, a possible problem for the CUDA compiler: {0}. Choose another one, for example -Work D:\gt' -f $root) }
  if ($root.Length -gt 60) { throw ('The path of the work folder is too long for some CUDA files: {0}. Choose a shorter one, for example -Work D:\gt' -f $root) }
  $Arch = @($Arch | ForEach-Object { $_ -split '[,\s]+' } | ForEach-Object { ($_ -replace '\.', '').Trim() } | Where-Object { $_ })
  if ($Arch.Count -eq 0) { $Arch = @(Find-Arch) }
  if ($Arch.Count -eq 0) { throw 'nvidia-smi found no cards. Write the architectures, for example -Arch 75,89' }
  if (@($Arch | Where-Object { $_ -notmatch '^\d{2,3}$' -or [int]$_ -lt 75 }).Count -gt 0) { throw ('These changes need Turing (75) or newer cards: {0}' -f ($Arch -join ', ')) }
  $archList = @($Arch | ForEach-Object { $_ + '-real' }) -join ';'
  $vs = Find-VisualStudio
  if ($null -eq $vs) {
    Write-Host '  Visual Studio with the C++ compiler and CMake was not found. Install the free Build Tools with this command, then run this script again:'
    Write-Host '  winget install --id Microsoft.VisualStudio.2022.BuildTools --override "--passive --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"'
    exit 1
  }
  $sdk = @(Get-ChildItem -Path (Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\Lib\*\um\x64\kernel32.lib') -ErrorAction SilentlyContinue)
  Write-Host ('  Visual Studio: {0}' -f $vs.Path)
  Write-Host ('  C++ compiler: {0}; CMake and Ninja: found; Windows SDK: {1}' -f $vs.Version, $(if ($sdk.Count -gt 0) { 'found' } else { 'NOT FOUND' }))
  if ($sdk.Count -eq 0) { throw 'The Windows SDK is missing: open Visual Studio Installer, Modify, and add "Desktop development with C++".' }
  $git = Find-Git $vs.Path
  if (-not $git) { throw 'git was not found. Install it with: winget install --id Git.Git' }
  Write-Host ('  git: found; architectures: {0}' -f $archList)
  $free = (Get-PSDrive -Name ($root.Substring(0, 1))).Free
  Write-Host ('  Free space on {0}: {1:N0} GB' -f $root.Substring(0, 2), ($free / 1e9))
  if ($free -lt 12e9) { throw 'At least 12 GB of free space are needed.' }
  if ($Clean) {
    if (-not (Test-Path -LiteralPath (Join-Path $bin 'llama-server.exe'))) { throw 'There is no finished program in bin yet: nothing deleted.' }
    foreach ($d in @($downloads, $cuda, $src, $build, $tmp)) { Remove-Own $d }
    Write-Host 'Deleted sources, tools and downloads. The program in bin stays.'
    exit 0
  }
  if ($CheckOnly) { Write-Host 'All the tools are here.'; exit 0 }
  if ($Jobs -lt 1) { $Jobs = [math]::Max(2, [math]::Min(12, [int]([Environment]::ProcessorCount / 2))) }
  foreach ($d in @($root, $downloads, $tmp)) { New-Folder $d }

  Write-Host ''
  Write-Host '2. Downloads'
  Get-Checked $source.Url (Join-Path $downloads $source.Name) $source.Sha
  foreach ($p in $packages) { Get-Checked ($pypi + $p.Path + $p.Name) (Join-Path $downloads $p.Name) $p.Sha }

  Write-Host ''
  Write-Host '3. Sources and compiler'
  $cudaOk = Join-Path $cuda 'ready.txt'
  if (-not (Test-Path -LiteralPath $cudaOk)) {
    Remove-Own $cuda
    New-Folder $cuda
    # inside each package the files are in nvidia\cu13: the package information (*.dist-info) has one level less and is left out
    foreach ($p in $packages) {
      & $tar -xf (Join-Path $downloads $p.Name) -C $cuda --strip-components 2 'nvidia/cu13'
      if ($LASTEXITCODE -ne 0) { throw ('Extraction failed (tar, code {0}): {1}' -f $LASTEXITCODE, $p.Name) }
    }
    foreach ($f in @('bin\nvcc.exe', 'bin\ptxas.exe', 'nvvm\bin\cicc.exe', 'nvvm\libdevice\libdevice.10.bc', 'include\crt\host_config.h', 'include\cublas_v2.h', 'include\cccl\cub\cub.cuh', 'lib\x64\cudart_static.lib', 'lib\x64\cuda.lib', 'bin\x86_64\cublas64_13.dll', 'bin\x86_64\cublasLt64_13.dll')) {
      if (-not (Test-Path -LiteralPath (Join-Path $cuda $f))) { throw ('Missing in the CUDA packages: {0}' -f $f) }
    }
    [System.IO.File]::WriteAllText($cudaOk, "CUDA 13.5 compiler packages`r`n")
  }
  Write-Host '  CUDA 13.5 compiler: ready.'
  $srcOk = Join-Path $src 'glimmer-turbo-changes.txt'
  $manifestSha = Sha256 $manifest
  $isReady = (Test-Path -LiteralPath $srcOk) -and ((Get-Content -LiteralPath $srcOk -TotalCount 1) -eq $manifestSha)
  if ($Fresh -or -not $isReady) {
    Remove-Own $src
    Remove-Own $build
    New-Folder $src
    Expand-To (Join-Path $downloads $source.Name) $src 1
    # Without a repository of its own, git would look at this one and skip every file of the patches without an error.
    & $git -C $src init -q
    if ($LASTEXITCODE -ne 0) { throw ('git init failed (code {0}).' -f $LASTEXITCODE) }
    foreach ($p in @(Get-ChildItem -LiteralPath $patches -Filter '*.patch' | Sort-Object Name)) {
      & $git -C $src -c core.autocrlf=false -c core.eol=lf apply --whitespace=nowarn $p.FullName
      if ($LASTEXITCODE -ne 0) { throw ('The patch does not apply: {0}' -f $p.Name) }
      Write-Host ('  {0}: applied.' -f $p.Name)
    }
    Remove-Item -LiteralPath (Join-Path $src '.git') -Recurse -Force
    $wrong = @()
    $rows = @(Get-Content -LiteralPath $manifest | Where-Object { $_.Trim() })
    foreach ($row in $rows) {
      $sha, $name = $row -split '\s+', 2
      $file = Join-Path $src $name
      if (-not (Test-Path -LiteralPath $file) -or (Sha256 $file) -ne $sha) { $wrong += $name }
    }
    if ($wrong.Count -gt 0) { throw ('{0} files are not as expected after the patches, the first is {1}.' -f $wrong.Count, $wrong[0]) }
    Write-Host ('  {0} changed files: SHA-256 verified.' -f $rows.Count)
    [System.IO.File]::WriteAllText($srcOk, ($manifestSha + "`r`n"))
  }
  foreach ($n in 'cublas.def', 'cublasLt.def') { Copy-Item -LiteralPath (Join-Path $repo ('windows\' + $n)) -Destination (Join-Path $cuda $n) -Force }
  Write-Host '  llama.cpp e922afc with the glimmer-turbo changes: ready.'

  Write-Host ''
  Write-Host ('4. Compiling with {0} jobs. Do not close this window; log: {1}' -f $Jobs, $log)
  $bat = Join-Path $root 'build.bat'
  $lines = @(
    '@echo off',
    ('call "{0}"' -f $vs.Vars),
    'if errorlevel 1 exit /b 1',
    ('set "TEMP={0}"' -f $tmp),
    ('set "TMP={0}"' -f $tmp),
    ('set "CUDA_PATH={0}"' -f $cuda),
    ('set "CUDA_HOME={0}"' -f $cuda),
    ('set "CUDAToolkit_ROOT={0}"' -f $cuda),
    ('set "PATH={0}\bin;{0}\bin\x86_64;{1};{2};%PATH%"' -f $cuda, (Split-Path $vs.CMake -Parent), (Split-Path $vs.Ninja -Parent)),
    # the cuBLAS package has no import libraries: they are made here from the list of its functions
    ('lib /nologo /machine:x64 "/def:{0}\cublas.def" "/out:{0}\lib\x64\cublas.lib"' -f $cuda),
    'if errorlevel 1 exit /b 1',
    ('lib /nologo /machine:x64 "/def:{0}\cublasLt.def" "/out:{0}\lib\x64\cublasLt.lib"' -f $cuda),
    'if errorlevel 1 exit /b 1',
    ('"{0}" -S "{1}" -B "{2}" -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_C_COMPILER=cl -DCMAKE_CXX_COMPILER=cl "-DCMAKE_CUDA_COMPILER={3}/bin/nvcc.exe" "-DCUDAToolkit_ROOT={3}" -DGGML_CUDA=ON "-DCMAKE_CUDA_ARCHITECTURES={4}" -DGGML_CUDA_FA_ALL_QUANTS=OFF -DGGML_NATIVE=OFF -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF -DLLAMA_BUILD_UI=OFF -DLLAMA_USE_PREBUILT_UI=OFF -DLLAMA_BUILD_SERVER=ON -DLLAMA_OPENSSL=OFF' -f $vs.CMake, $src.Replace('\', '/'), $build.Replace('\', '/'), $cuda.Replace('\', '/'), $archList),
    'if errorlevel 1 exit /b 1',
    ('"{0}" --build "{1}" --target llama-server -j {2}' -f $vs.CMake, $build, $Jobs),
    'if errorlevel 1 exit /b 1',
    'exit /b 0'
  )
  [System.IO.File]::WriteAllText($bat, (($lines -join "`r`n") + "`r`n"), [System.Text.Encoding]::ASCII)
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  $p = Start-Process -FilePath $env:ComSpec -ArgumentList ('/d /c ""{0}" > "{1}" 2>&1"' -f $bat, $log) -NoNewWindow -PassThru
  $null = $p.Handle
  $last = ''
  while (-not $p.HasExited) {
    Start-Sleep -Seconds 5
    $now = ''
    foreach ($row in @(Get-Content -LiteralPath $log -Tail 30 -ErrorAction SilentlyContinue)) { $m = [regex]::Match([string]$row, '^\[(\d+)/(\d+)\]'); if ($m.Success) { $now = '{0} of {1} steps' -f $m.Groups[1].Value, $m.Groups[2].Value } }
    if ($now -and $now -ne $last) { Write-Host ("`r  {0}, {1:N0} minutes      " -f $now, $sw.Elapsed.TotalMinutes) -NoNewline; $last = $now }
  }
  $p.WaitForExit()
  Write-Host ''
  if ($p.ExitCode -ne 0) {
    Write-Host '  The build stopped. Error lines:'
    Select-String -LiteralPath $log -Pattern 'error|FAILED|fatal|cannot find|not found' | Select-Object -First 15 | ForEach-Object { Write-Host ('    ' + $_.Line.Substring(0, [math]::Min(300, $_.Line.Length))) }
    throw ('Compilation failed (code {0}). The whole log is in {1}' -f $p.ExitCode, $log)
  }

  Write-Host ''
  Write-Host '5. Finished program'
  New-Folder $bin
  foreach ($f in @(Get-ChildItem -LiteralPath (Join-Path $build 'bin') -File | Where-Object { $_.Extension -in '.exe', '.dll' })) { Copy-Item -LiteralPath $f.FullName -Destination $bin -Force }
  foreach ($n in 'cublas64_13.dll', 'cublasLt64_13.dll', 'cudart64_13.dll') { Copy-Item -LiteralPath (Join-Path $cuda ('bin\x86_64\' + $n)) -Destination $bin -Force }
  $exe = Join-Path $bin 'llama-server.exe'
  if (-not (Test-Path -LiteralPath $exe)) { throw ('Not found after the build: {0}' -f $exe) }
  $ErrorActionPreference = 'Continue'
  $rows = @(& $exe --list-devices 2>&1 | ForEach-Object { [string]$_ })
  $code = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'
  $cards = @($rows | Where-Object { $_ -match '^\s*CUDA\d+:' })
  $cards | ForEach-Object { Write-Host ('  ' + $_.Trim()) }
  if ($cards.Count -eq 0) { $rows | Select-Object -Last 10 | ForEach-Object { Write-Host ('    ' + $_) }; throw ('The program does not see the cards (code {0}).' -f $code) }
  [System.IO.File]::WriteAllText((Join-Path $bin 'VERSION.txt'), ("glimmer-turbo 837b16b + glimmer-turbo-sm75 v0.4.0 on llama.cpp e922afc, CUDA 13.5, " + $archList + "`r`n"))
  Write-Host ('Done in {0:N0} minutes: {1}' -f $sw.Elapsed.TotalMinutes, $exe)
  Write-Host 'Next: scripts\get-models.ps1, then scripts\start.ps1'
} catch {
  Write-Host ''
  Write-Host ('ERROR: ' + $_.Exception.Message)
  exit 1
}
