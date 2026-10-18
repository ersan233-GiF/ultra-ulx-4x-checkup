param([string]$ImagePath)
$ErrorActionPreference="Stop"
Add-Type -AssemblyName System.Drawing
$bmp=[System.Drawing.Bitmap]::FromFile($ImagePath)
"size: $($bmp.Width) x $($bmp.Height)"
$pts = @(
  @{n='画布左上角(2,2)';x=2;y=2},
  @{n='顶栏上方中线(480,2)';x=480;y=2},
  @{n='侧栏右间隙(172,60)';x=172;y=60},
  @{n='主面板内部(480,270)';x=480;y=270},
  @{n='主面板下间隙(480,502)';x=480;y=502},
  @{n='底栏内部(480,520)';x=480;y=520},
  @{n='左间隙(2,270)';x=2;y=270},
  @{n='右下角(958,538)';x=958;y=538}
)
foreach ($p in $pts) {
  $c = $bmp.GetPixel($p.x, $p.y)
  "{0,-22} rgb({1},{2},{3})  #{4:X2}{5:X2}{6:X2}" -f $p.n, $c.R, $c.G, $c.B, $c.R, $c.G, $c.B
}
""
"目标画布色 #dae8fc = rgb(218,232,252)"
$bmp.Dispose()
