#requires -Version 5.1
# Run after npm run verify. Never archive a folder that has been used as a vault.
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$Destination,
  [switch]$WithSample
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$project = (Get-Item -LiteralPath "$PSScriptRoot\..").FullName
$build = Join-Path $project 'build'
$version = (Get-Content "$project\package.json" -Encoding UTF8 -Raw | ConvertFrom-Json).version
$source = Get-Item -LiteralPath (Get-Content "$build\latest.txt" -Encoding UTF8 -Raw).Trim()
if ($source.Name -ne 'MyLife-便携版' -or $source.Parent.Name -notlike 'stage-*' -or $source.Parent.Parent.FullName -ne $build) {
  throw "需要刚打包的便携版目录"
}
if ((Get-Item -LiteralPath "$source\MyLife.exe").VersionInfo.ProductVersion -ne "$version.0") {
  throw "程序版本不匹配，请重新构建"
}
$sample = Join-Path $build '大学四年-示例.mylife'
if ($WithSample -and !(Test-Path -LiteralPath $sample -PathType Leaf)) { throw '请先生成体验年鉴' }
$files = Get-ChildItem -LiteralPath $source.FullName -Force -Recurse
foreach ($file in $files) {
  if (($file.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
      $file.Name -match '年鉴资料|体验年鉴|\.mylife|\.key$|\.sqlite|preview-cache|^test-only') {
    throw "目录内有资料、链接或测试文件，停止打包。$($file.Name)"
  }
}
$dest = Join-Path $Destination "MyLife-$version"
if (Test-Path -LiteralPath $dest) { throw "目标已存在，请保留原目录并更换输出位置。$dest" }
$root = (New-Item -ItemType Directory -Path $dest).FullName
$zip = Join-Path $root "MyLife-桌面版-$version.zip"
[IO.Compression.ZipFile]::CreateFromDirectory($source.FullName, $zip, [IO.Compression.CompressionLevel]::Optimal, $true, [Text.Encoding]::UTF8)
$expected = @{}
foreach ($file in $files) {
  if (!$file.PSIsContainer) {
    $relative = $file.FullName.Substring($source.Parent.FullName.Length + 1).Replace('\','/')
    $expected[$relative] = (Get-FileHash -LiteralPath $file.FullName).Hash
  }
}
$archive = [IO.Compression.ZipFile]::OpenRead($zip)
try {
  $seen = @{}
  foreach ($e in $archive.Entries) {
    if (!$e.Name) { continue }
    if (!$expected.ContainsKey($e.FullName) -or $seen.ContainsKey($e.FullName)) { throw "异常文件名 $($e.FullName)" }
    $stream = $e.Open()
    try { $digest = (Get-FileHash -InputStream $stream).Hash } finally { $stream.Dispose() }
    if ($digest -ne $expected[$e.FullName]) { throw "校验失败 $($e.FullName)" }
    $seen[$e.FullName] = $true
  }
  if ($seen.Count -ne $expected.Count) { throw "压缩包文件不完整" }
} finally { $archive.Dispose() }
if ($WithSample) {
  Copy-Item -LiteralPath $source.FullName -Destination (Join-Path $root 'MyLife-正式版') -Recurse
  $demo = Join-Path $root 'MyLife-体验版'
  Copy-Item -LiteralPath $source.FullName -Destination $demo -Recurse
  foreach ($name in $expected.Keys) {
    $target = Join-Path $demo $name.Substring($source.Name.Length + 1)
    if ((Get-FileHash -LiteralPath $target).Hash -ne $expected[$name]) { throw "副本校验失败 $name" }
  }
  New-Item -ItemType Directory -Path "$demo\年鉴资料" | Out-Null
  Copy-Item -LiteralPath $sample -Destination "$demo\年鉴资料\我的年鉴.mylife"
  if ((Get-FileHash -LiteralPath $sample).Hash -ne (Get-FileHash -LiteralPath "$demo\年鉴资料\我的年鉴.mylife").Hash) { throw '样本库校验失败' }
  & node --experimental-sqlite "$PSScriptRoot\prepare-demo.cjs" "$demo\年鉴资料\我的年鉴.mylife"
  if ($LASTEXITCODE -ne 0) { throw '示例年鉴初始化失败' }
  Set-Content -LiteralPath "$demo\体验年鉴.txt" -Value '这是独立样例，初始编辑密码为 12345678。记录自己的生活请打开旁边的 MyLife-正式版。' -Encoding UTF8
}
"已核对 $($expected.Count) 个程序文件。"
Get-FileHash -LiteralPath $zip
