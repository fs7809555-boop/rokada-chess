# Windows accessibility test of the unmodified distributable.
param([string]$Executable, [string]$ProofDir, [string]$TestDir)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class WindowInput {
  [StructLayout(LayoutKind.Sequential)] public struct Point {public int x,y;}
  [StructLayout(LayoutKind.Sequential)] public struct Rect {public int left,top,right,bottom;}
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x,int y);
  [DllImport("user32.dll")] static extern void mouse_event(uint flags,uint x,uint y,uint data,UIntPtr info);
  [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h, out Rect r);
  [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h, ref Point p);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  public static int[] Bounds(IntPtr window){
    Point p=new Point();
    Rect r;
    if(!GetClientRect(window,out r)||!ClientToScreen(window,ref p))throw new Exception("Invalid window");
    return new int[]{p.x,p.y,r.right,r.bottom};
  }
  [DllImport("user32.dll")] static extern void keybd_event(byte key,byte scan,uint flags,UIntPtr extra);
  [StructLayout(LayoutKind.Explicit, Size=40)]
  public struct Input {
    [FieldOffset(0)] public uint type;
    [FieldOffset(8)] public ushort key;
    [FieldOffset(10)] public ushort value;
    [FieldOffset(12)] public uint flags;
  }
  [DllImport("user32.dll")] static extern uint SendInput(uint count,Input[] data,int size);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  public static void FileName(IntPtr dialog,string file){
    // Windows common dialogs focus the filename field. Write only to this
    // application's own dialog and leave the user's clipboard untouched.
    if(dialog==IntPtr.Zero || dialog!=GetForegroundWindow())throw new Exception("Inactive file dialog");
    keybd_event(17,0,0,UIntPtr.Zero);
    keybd_event(65,0,0,UIntPtr.Zero);
    keybd_event(65,0,2,UIntPtr.Zero);
    keybd_event(17,0,2,UIntPtr.Zero);
    System.Threading.Thread.Sleep(120);
    Input[] chars=new Input[2*file.Length];
    for(int i=0;i<file.Length;i++) {
      chars[i*2]=new Input{type=1,value=file[i],flags=4};
      chars[i*2+1]=new Input{type=1,value=file[i],flags=6};
    }
    if(SendInput((uint)chars.Length,chars,Marshal.SizeOf(typeof(Input)))!=chars.Length)
      throw new Exception("File name could not be entered");
    System.Threading.Thread.Sleep(260);
    if(dialog!=GetForegroundWindow())throw new Exception("File dialog lost focus");
    keybd_event(13,0,0,UIntPtr.Zero);
    keybd_event(13,0,2,UIntPtr.Zero);
  }
  public static void Shortcut(int digit){
    byte code=(byte)(48+digit);
    keybd_event(17,0,0,UIntPtr.Zero);
    System.Threading.Thread.Sleep(80);
    keybd_event(code,0,0,UIntPtr.Zero);
    System.Threading.Thread.Sleep(150);
    keybd_event(code,0,2,UIntPtr.Zero);
    keybd_event(17,0,2,UIntPtr.Zero);
  }
  public static void Click(int x,int y){
    if(!SetCursorPos(x,y))throw new Exception("Mouse input unavailable");
    System.Threading.Thread.Sleep(60);
    mouse_event(2,0,0,0,UIntPtr.Zero);
    System.Threading.Thread.Sleep(45);
    mouse_event(4,0,0,0,UIntPtr.Zero);
    SetCursorPos(4,4);
  }
}
'@
$subtree=[System.Windows.Automation.TreeScope]::Descendants
$element=[System.Windows.Automation.AutomationElement]
$all=[System.Windows.Automation.Condition]::TrueCondition
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--force-renderer-accessibility'
$env:WEBVIEW2_USER_DATA_FOLDER=(Join-Path $TestDir 'WebView2')
$base=(Resolve-Path $Executable).Path
function Start-Rokada {
  $script:app=Start-Process -FilePath $base -PassThru
  $until=(Get-Date).AddSeconds(25)
  do {
    Start-Sleep -Milliseconds 200
    $app.Refresh()
    if($app.HasExited){throw "Game exited with code $($app.ExitCode)"}
  } until ($app.MainWindowHandle -ne 0 -or (Get-Date) -ge $until)
  $script:root=$element::FromHandle($app.MainWindowHandle)
  [void][WindowInput]::SetForegroundWindow($app.MainWindowHandle)
}
function Stop-Rokada {
  if(!$app.CloseMainWindow() -or !$app.WaitForExit(8000)) {throw 'App could not be closed'}
  if($app.ExitCode -ne 0) {throw "Windows exit code $($app.ExitCode)"}
}
function Find-Control([string]$name, [int]$seconds=20) {
  $until=(Get-Date).AddSeconds($seconds)
  $filter=[System.Windows.Automation.PropertyCondition]::new($element::NameProperty,$name)
  do {
    $found=$root.FindFirst($subtree,$filter)
    if($found) {return $found}
    Start-Sleep -Milliseconds 120
  } while((Get-Date) -lt $until)
  throw "Missing $name"
}
function Use-Control([string]$name) {
  $node=Find-Control $name
  if ($node.Current.IsOffscreen) {
    $scroll=$node.GetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern)
    $scroll.ScrollIntoView()
    Start-Sleep -Milliseconds 320
  }
  $r=$node.Current.BoundingRectangle
  Write-Host "Click" $name $r
  if ($r.Width -lt 1 -or $r.Height -lt 1) {throw "Invisible $name"}
  [WindowInput]::Click([int]($r.X+$r.Width/2),[int]($r.Y+$r.Height/2))
  Start-Sleep -Milliseconds 280
}
function Save-Picture([string]$name) {
  Start-Sleep -Milliseconds 370
  $box=[WindowInput]::Bounds($app.MainWindowHandle)
  $image=[Drawing.Bitmap]::new($box[2],$box[3])
  $graphics=[Drawing.Graphics]::FromImage($image)
  try {
    $graphics.CopyFromScreen($box[0],$box[1],0,0,$image.Size)
    $image.Save((Join-Path $ProofDir ($name+'.jpg')),[Drawing.Imaging.ImageFormat]::Jpeg)
  } finally {$graphics.Dispose(); $image.Dispose()}
}
function Complete-Picker([string]$title, [string]$path){
  $desktop=$element::RootElement
  $filter=[System.Windows.Automation.PropertyCondition]::new($element::NameProperty,$title)
  $until=(Get-Date).AddSeconds(14)
  do {
    $dialog=$desktop.FindFirst([System.Windows.Automation.TreeScope]::Children,$filter)
    if(!$dialog) { $dialog=$root.FindFirst($subtree,$filter) }
    if ($dialog -and $dialog.Current.ProcessId -eq $app.Id) { break }
    Start-Sleep -Milliseconds 180
  } while((Get-Date) -lt $until)
  if (!$dialog -or $dialog.Current.ProcessId -ne $app.Id) {throw "File picker not found $title"}
  Start-Sleep -Milliseconds 600
  $handle=[IntPtr]$dialog.Current.NativeWindowHandle
  [void][WindowInput]::SetForegroundWindow($handle)
  Start-Sleep -Milliseconds 250
  [WindowInput]::FileName($handle,$path)
  Start-Sleep -Milliseconds 860
}
function Switch-Window([string]$command) {
  python windows/window-test.py $app.Id $command
  if ($LASTEXITCODE -ne 0) {throw $command}
}
try {
  Start-Rokada
  [void](Find-Control 'e2, Пешка, белые' 40)
  Use-Control 'Горизонтально'
  Save-Picture 'wide'
  $wide=$root.Current.BoundingRectangle.Width
  Use-Control 'Вертикально'
  Save-Picture 'tall'
  $tall=$root.Current.BoundingRectangle.Width
  if ($wide -le $tall) {throw 'Expected a narrower native window'}
  Write-Host "Native widths" $wide $tall
  [void][WindowInput]::SetForegroundWindow($app.MainWindowHandle)
  [WindowInput]::Shortcut(1)
  Start-Sleep -Milliseconds 300
  python windows/window-test.py $app.Id resize 390 595
  Save-Picture 'compact'
  python windows/window-test.py $app.Id resize 966 651
  Save-Picture 'auto'
  [void][WindowInput]::SetForegroundWindow($app.MainWindowHandle)
  [WindowInput]::Shortcut(2)
  Start-Sleep -Milliseconds 500
  if ($root.Current.BoundingRectangle.Width -lt ($wide-2)) {throw 'Ctrl+2 did not change the window'}
  Use-Control 'e2, Пешка, белые'
  $timer=[Diagnostics.Stopwatch]::StartNew()
  Use-Control 'e4'
  [void](Find-Control 'e4, Пешка, белые')
  [void](Find-Control 'Вы Ваш ход' 40)
  Write-Host "Bot returned in" $timer.ElapsedMilliseconds "ms"
  if($timer.ElapsedMilliseconds -lt 780){throw 'Instant bot'}
  Save-Picture 'game'
  Switch-Window 'minimize'
  Start-Sleep -Milliseconds 600
  Switch-Window 'restore'
  Use-Control 'Продолжить'
  Use-Control 'Тренер'
  Use-Control 'Какой ход лучше?'
  [void](Find-Control 'Показать на доске' 55)
  $reply=($root.FindAll($subtree,$all) | ForEach-Object {$_.Current.Name}) -join ' '
  Write-Host 'OpenUI reply in release build' $reply
  if($reply -notmatch 'Stockfish 19') {throw 'Missing engine response'}
  Save-Picture 'coach'
  Use-Control 'Показать на доске'
  [void](Find-Control 'e4, Пешка, белые')
  Use-Control 'Школа'
  Use-Control 'Начать курс'
  Use-Control 'e4'
  [void](Find-Control 'Верно!')
  Save-Picture 'lesson'
  Use-Control 'Назад'
  Use-Control 'Игра'
  [void][WindowInput]::SetForegroundWindow($app.MainWindowHandle)
  [WindowInput]::Shortcut(3)
  Start-Sleep -Milliseconds 550
  Use-Control 'Продолжить'
  Stop-Rokada
  Start-Sleep -Seconds 1
  Start-Rokada
  [void](Find-Control 'e4, Пешка, белые' 40)
  [void](Find-Control 'Продолжить')
  if([Math]::Abs($root.Current.BoundingRectangle.Width - $tall) -gt 3) {throw 'Window width reset on restart'}
  Save-Picture 'restart'
  Use-Control 'Настройки'
  Use-Control 'Резервная копия'
  $copy=Join-Path $TestDir 'test-profile.json'
  if (Test-Path $copy) { throw 'Test backup must have a fresh file name' }
  Use-Control 'Сохранить в файл'
  Complete-Picker 'Сохранить копию Рокады' $copy
  [void](Find-Control 'Копия сохранена.')
  Write-Host 'Compressed profile size in bytes' (Get-Item $copy).Length
  Use-Control 'Выбрать копию'
  Complete-Picker 'Выбрать копию Рокады' $copy
  [void](Find-Control 'Заменить прогресс?')
  Save-Picture 'backup'
  Use-Control 'Заменить'
  [void](Find-Control 'Данные восстановлены')
  [void](Find-Control 'e4, Пешка, белые')
  [void](Find-Control 'Продолжить')
  Stop-Rokada
  Write-Host 'Release EXE verified with Windows UI Automation'
} catch {
  if ($root -and !$app.HasExited) {
    $root.FindAll($subtree,$all) | ForEach-Object { Write-Host $_.Current.ControlType.ProgrammaticName $_.Current.Name }
    Save-Picture 'failure'
  }
  throw
} finally {
  if ($app -and !$app.HasExited) { $app.Kill() }
}
