param(
	[int]$ProcessId = 0,
	[string]$WindowTitle = "Garry's Mod",
	[string]$OutputPath = ""
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

if (-not ("DpiCap.Native" -as [type])) {
	Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

namespace DpiCap {
	public static class Native {
		[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
		[DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hwnd, IntPtr hdc, uint flags);
		[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hwnd, out RECT r);
		[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hwnd);
		[StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
	}
}
"@
}

[DpiCap.Native]::SetProcessDPIAware() | Out-Null

if ($ProcessId -le 0) {
	$p = Get-Process -Name gmod -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
} else {
	$p = Get-Process -Id $ProcessId
}
if (-not $p) { throw "no gmod process with a window" }
$hwnd = $p.MainWindowHandle
if ($hwnd -eq 0) { throw "process has no main window handle" }

$r = New-Object DpiCap.Native+RECT
[DpiCap.Native]::GetWindowRect($hwnd, [ref]$r) | Out-Null
$w = $r.Right - $r.Left
$h = $r.Bottom - $r.Top
if ($w -le 0 -or $h -le 0) { throw "bad window rect: $w x $h" }

$bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$gfx = [System.Drawing.Graphics]::FromImage($bmp)
$hdc = $gfx.GetHdc()
$ok = [DpiCap.Native]::PrintWindow($hwnd, $hdc, 2)
$gfx.ReleaseHdc($hdc)
$gfx.Dispose()

if (-not $OutputPath) { $OutputPath = Join-Path $env:TEMP ("gmodcap-" + [guid]::NewGuid().ToString("N") + ".png") }
$bmp.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)

# 空白检测: 采样像素方差
$samples = 0; $sum = 0.0; $sumsq = 0.0
for ($y = 0; $y -lt $h; $y += [Math]::Max(1, [int]($h/40))) {
	for ($x = 0; $x -lt $w; $x += [Math]::Max(1, [int]($w/40))) {
		$c = $bmp.GetPixel($x, $y)
		$v = ($c.R + $c.G + $c.B) / 3.0
		$samples++; $sum += $v; $sumsq += $v * $v
	}
}
$mean = $sum / $samples
$variance = ($sumsq / $samples) - ($mean * $mean)
$bmp.Dispose()

[ordered]@{
	ok = $ok
	path = $OutputPath
	width = $w
	height = $h
	mean = [Math]::Round($mean, 2)
	variance = [Math]::Round($variance, 1)
	blank = ($variance -lt 5)
} | ConvertTo-Json -Compress
