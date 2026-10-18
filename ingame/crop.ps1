param([string]$In,[string]$Out,[int]$X,[int]$Y,[int]$W,[int]$H,[int]$Scale=1)
$ErrorActionPreference="Stop"
Add-Type -AssemblyName System.Drawing
$src=[System.Drawing.Bitmap]::FromFile($In)
$dw=[int]($W*$Scale); $dh=[int]($H*$Scale)
$dst=New-Object System.Drawing.Bitmap($dw,$dh,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g=[System.Drawing.Graphics]::FromImage($dst)
$g.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$g.PixelOffsetMode=[System.Drawing.Drawing2D.PixelOffsetMode]::Half
$g.DrawImage($src,(New-Object System.Drawing.Rectangle(0,0,$dw,$dh)),(New-Object System.Drawing.Rectangle($X,$Y,$W,$H)),[System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose()
$dst.Save($Out,[System.Drawing.Imaging.ImageFormat]::Png)
$dst.Dispose(); $src.Dispose()
"$Out  ($dw x $dh)"
