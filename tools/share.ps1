#requires -Version 5.1
# Wrap the two verified 1.4.9 archives only. Do not ingest a live installation.
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$Packages,
  [Parameter(Mandatory)][string]$Destination
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$project = (Get-Item -LiteralPath "$PSScriptRoot\..").FullName
$compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$icon = "$project\build\MyLife.ico"
$variants = @(
  @{Name='正式版'; Root='MyLife-便携版'; File='MyLife-1.4.9-win-x64.zip'; Hash='21b632b1dc36e3fc68cd2f74fc3ac12c0b2703869f844c84ee9967e1b0ee6ff5'},
  @{Name='体验版'; Root='MyLife-体验版'; File='MyLife-1.4.9-demo-win-x64.zip'; Hash='9c570cd57ae65db9f5337c8f59afbc8cc54d82a624c2553bb6dee94d4e34e538'}
)
foreach ($v in $variants) {
  if ((Get-FileHash -LiteralPath (Join-Path $Packages $v.File)).Hash -ne $v.Hash) { throw "请使用已验证的原始包 $($v.File)" }
}
if (Test-Path -LiteralPath $Destination) { throw '输出目录已存在，请另选空闲位置。' }
$stage = (New-Item -ItemType Directory -Path "$project\build\wrapper-$([guid]::NewGuid().ToString('N'))").FullName
$launcher = Join-Path $stage '双击打开 MyLife.exe'
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /reference:System.Windows.Forms.dll "/win32icon:$icon" "/out:$launcher" "$PSScriptRoot\Launcher.cs"
if ($LASTEXITCODE -ne 0) { throw '启动程序编译失败' }
$dest = (New-Item -ItemType Directory -Path $Destination).FullName
$send = (New-Item -ItemType Directory -Path "$dest\发给朋友").FullName
foreach ($v in $variants) {
  $name = $v.Name
  $folder = (New-Item -ItemType Directory -Path "$dest\MyLife-$name").FullName
  $program = Join-Path $folder '程序文件'
  [IO.Compression.ZipFile]::ExtractToDirectory((Join-Path $Packages $v.File),$folder,[Text.Encoding]::UTF8)
  Rename-Item -LiteralPath (Join-Path $folder $v.Root) -NewName '程序文件'
  Copy-Item -LiteralPath $launcher -Destination $folder
  $label = if ($name -eq '体验版') {
    '这是体验版，内含示例日记和照片。进入编辑时，初始密码为 12345678。记录自己的生活请使用正式版。'
  } else {
    '这是正式版。第一次打开是一本空白年鉴，默认没有密码。打开封面后，可从“写下第一篇”开始。'
  }
  $instructions = @"
MyLife  ·  $name  1.4.9    /    Windows 64 位

第一次使用
1. 右键点击收到的 ZIP 文件，选择“全部解压”，完成后打开解压出来的文件夹。
2. 双击紫色图标“双击打开 MyLife”。文件名末尾可能显示 .exe。
3. $label

保存与备份
年鉴保存在“程序文件”里面的“年鉴资料”文件夹中。请保留整个文件夹，不能只移动紫色图标。
换电脑前请先备份并完全退出 MyLife，再复制整个“MyLife-$name”文件夹。
给朋友分享时，请发送收到的原始 ZIP，不要重新压缩使用过的文件夹。

更多功能和隐私设置见“程序文件”里的“使用说明.txt”。
"@
  [IO.File]::WriteAllText("$folder\使用说明.txt",$instructions,[Text.UTF8Encoding]::new($true))
  $zip = Join-Path $send "MyLife-$name-1.4.9.zip"
  [IO.Compression.ZipFile]::CreateFromDirectory($folder,$zip,[IO.Compression.CompressionLevel]::Optimal,$true,[Text.Encoding]::UTF8)
  $archive = [IO.Compression.ZipFile]::OpenRead($zip)
  try {
    $entries = @{}
    foreach ($entry in $archive.Entries) {
      if (!$entry.Name) { continue }
      $path = $entry.FullName.Replace('/','\')
      if ($entries.ContainsKey($path)) { throw "重复文件 $path" }
      $entries[$path] = $true
      $stream = $entry.Open()
      try { $actual = (Get-FileHash -InputStream $stream).Hash } finally { $stream.Dispose() }
      if ($actual -ne (Get-FileHash -LiteralPath (Join-Path $dest $path)).Hash) { throw "校验失败 $path" }
    }
    $count = if ($name -eq '体验版') { 415 } else { 413 }
    if ($entries.Count -ne $count) { throw '文件数错误' }
    Write-Output "$name  $count 个文件校验通过"
  } finally { $archive.Dispose() }
}
