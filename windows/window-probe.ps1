param([int]$AppID, [string]$OutputPath)
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms
$main = Get-Process -Id $AppID
$children = Get-CimInstance Win32_Process -Filter "ParentProcessId=$AppID AND Name='msedgewebview2.exe'"
foreach($child in $children) {
  $flags=[regex]::Matches($child.CommandLine,'--(?:remote-debugging-port=\d+|webview-exe-name=\S+|force-renderer-accessibility|disable-gpu|enable-automation)\b')
  Write-Host "WebView flags" ($flags.Value -join ' ')
}
$root=[System.Windows.Automation.AutomationElement]::FromHandle($main.MainWindowHandle)
$all=[System.Windows.Automation.Condition]::TrueCondition
$tree=[System.Windows.Automation.TreeScope]::Descendants
[void]$root.FindAll($tree,$all)
Start-Sleep -Milliseconds 1300
$items=$root.FindAll($tree,$all)
Write-Host "Native accessibility tree" $items.Count
foreach($item in $items) {
  $node=$item.Current
  if ($node.Name.Length -gt 0) { Write-Host $node.ControlType.ProgrammaticName $node.Name.Substring(0,[Math]::Min(88,$node.Name.Length)) }
}
$box=$root.Current.BoundingRectangle
Write-Host "Window" $box
if ($box.Width -gt 0 -and $box.Height -gt 0 -and $box.Width -lt 4096 -and $box.Height -lt 4096) {
  $image=[Drawing.Bitmap]::new([int]$box.Width,[int]$box.Height)
  $graphics=[Drawing.Graphics]::FromImage($image)
  $graphics.CopyFromScreen([int]$box.X,[int]$box.Y,0,0,$image.Size)
  $image.Save((Join-Path $OutputPath 'release.jpg'),[Drawing.Imaging.ImageFormat]::Jpeg)
  $graphics.Dispose()
  $image.Dispose()
}
