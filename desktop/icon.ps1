Add-Type -AssemblyName System.Drawing
$sizes=16,24,32,48,64,128,256
$images=@()
foreach($n in $sizes){
 $img=[Drawing.Bitmap]::new($n,$n)
 $g=[Drawing.Graphics]::FromImage($img)
 $g.ScaleTransform($n/32.0,$n/32.0)
 $g.SmoothingMode='AntiAlias'
 $p=[Drawing.Drawing2D.GraphicsPath]::new()
 $p.AddArc(1,1,12,12,180,90);$p.AddArc(19,1,12,12,270,90);$p.AddArc(19,19,12,12,0,90);$p.AddArc(1,19,12,12,90,90);$p.CloseFigure()
 $g.FillPath([Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(32,29,46)),$p)
 $g.DrawPath([Drawing.Pen]::new([Drawing.Color]::FromArgb(102,93,146),0.75),$p)
 $g.SmoothingMode='None'
 $a=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(189,168,255))
 $l=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(244,241,255))
 $g.FillRectangle($l,7,6,18,3);$g.FillRectangle($a,7,23,18,3)
 for($i=0;$i -lt 4;$i++){
  $x=9+$i*2;$r=20-$i*2
  $g.FillRectangle($l,$x,(9+2*$i),3,2);$g.FillRectangle($l,$r,(9+2*$i),3,2)
  $g.FillRectangle($a,$x,(21-2*$i),3,2);$g.FillRectangle($a,$r,(21-2*$i),3,2)
 }
 $g.FillRectangle($a,13,21,6,2)
 $stream=[IO.MemoryStream]::new();$img.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
 $images+=,($stream.ToArray());$g.Dispose();$img.Dispose()
}
$bw=[IO.BinaryWriter]::new([IO.File]::Create("$PSScriptRoot\capsule.ico"))
$bw.Write([uint16]0);$bw.Write([uint16]1);$bw.Write([uint16]$sizes.Count)
$offset=6+16*$sizes.Count
for($i=0;$i -lt $sizes.Count;$i++){
 $n=[byte]($sizes[$i]%256);$bw.Write($n);$bw.Write($n);$bw.Write([uint16]0);$bw.Write([uint16]1);$bw.Write([uint16]32)
 $bw.Write([int]$images[$i].Length);$bw.Write([int]$offset);$offset+=$images[$i].Length
}
foreach($bytes in $images){$bw.Write([byte[]]$bytes)}
$bw.Dispose()
