param([string]$ImagePath)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$bmp = [System.Drawing.Bitmap]::FromFile($ImagePath)
$w = $bmp.Width; $h = $bmp.Height
$counts = @{}
$target = @{ r = 218; g = 232; b = 252 }
$minX = $w; $minY = $h; $maxX = -1; $maxY = -1; $hits = 0
$white = 0; $grey = 0
for ($y = 0; $y -lt $h; $y += 2) {
  for ($x = 0; $x -lt $w; $x += 2) {
    $c = $bmp.GetPixel($x, $y)
    $key = "$($c.R),$($c.G),$($c.B)"
    if ($counts.ContainsKey($key)) { $counts[$key]++ } else { $counts[$key] = 1 }
    if ([Math]::Abs($c.R - 218) -le 2 -and [Math]::Abs($c.G - 232) -le 2 -and [Math]::Abs($c.B - 252) -le 2) {
      $hits++
      if ($x -lt $minX) { $minX = $x }; if ($x -gt $maxX) { $maxX = $x }
      if ($y -lt $minY) { $minY = $y }; if ($y -gt $maxY) { $maxY = $y }
    }
    if ($c.R -eq 255 -and $c.G -eq 255 -and $c.B -eq 255) { $white++ }
    if ([Math]::Abs($c.R - $c.G) -le 3 -and [Math]::Abs($c.G - $c.B) -le 3 -and $c.R -ge 100 -and $c.R -le 200) { $grey++ }
  }
}
$bmp.Dispose()
$top = $counts.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 6
"### 采样: $w x $h (每 2px)"
"### 出现最多的颜色"
foreach ($e in $top) { "  {0,-16} {1}" -f $e.Key, $e.Value }
""
"### 目标色 218,232,252 (#dae8fc 画布底)"
"  命中采样点: $hits"
if ($hits -gt 0) {
  "  包围盒: x $minX..$maxX ($($maxX-$minX) px), y $minY..$maxY ($($maxY-$minY) px)"
} else {
  "  未出现 => 画布底色没有绘制到屏幕上"
}
""
"纯白采样点: $white"
"中性灰采样点: $grey"
