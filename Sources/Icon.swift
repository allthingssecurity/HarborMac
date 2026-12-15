import AppKit
let fm=FileManager.default
try fm.createDirectory(atPath:"build/Harbor.iconset",withIntermediateDirectories:true)
func rgb(_ n:Int)->NSColor{
    NSColor(srgbRed:CGFloat(n>>16)/255,green:CGFloat(n>>8 & 255)/255,blue:CGFloat(n&255)/255,alpha:1)
}
for n in [16,32,128,256,512] {
    for scale in [1,2] {
        let px=n*scale
        let bitmap=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:px,pixelsHigh:px,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        NSGraphicsContext.saveGraphicsState()
        let ctx=NSGraphicsContext(bitmapImageRep:bitmap)!
        NSGraphicsContext.current=ctx
        ctx.cgContext.scaleBy(x:CGFloat(px)/1024,y:CGFloat(px)/1024)
        let frame=NSBezierPath(roundedRect:NSRect(x:84,y:84,width:856,height:856),xRadius:196,yRadius:196)
        let shadow=NSShadow();shadow.shadowColor=NSColor.black.withAlphaComponent(0.28);shadow.shadowBlurRadius=CGFloat(px)*0.03;shadow.shadowOffset=NSSize(width:0,height:-CGFloat(px)*0.02)
        NSGraphicsContext.saveGraphicsState();shadow.set();rgb(0x0f4855).setFill();frame.fill();NSGraphicsContext.restoreGraphicsState()
        NSGradient(starting:rgb(0x0c3647),ending:rgb(0x16968c))!.draw(in:frame,angle:90)
        frame.addClip()
        func shape(_ points:[(Int,Int)],_ color:Int){
            let path=NSBezierPath()
            for (i,p) in points.enumerated(){
                let v=NSPoint(x:p.0,y:p.1)
                if i==0{path.move(to:v)}else{path.line(to:v)}
            }
            path.close();rgb(color).setFill();path.fill()
        }
        rgb(0xffc365).setFill();NSBezierPath(ovalIn:NSRect(x:600,y:620,width:154,height:154)).fill()
        shape([(215,425),(497,812),(497,425)],0xfff9e9)
        shape([(542,425),(542,676),(794,425)],0x94ebd2)
        shape([(202,380),(823,380),(718,266),(320,266)],0xfff9e9)
        shape([(202,380),(555,380),(320,266)],0xe0eddf)
        shape([(303,214),(462,234),(728,214),(532,199)],0x6fcfc2)
        NSGraphicsContext.restoreGraphicsState()
        let name="icon_\(n)x\(n)"+(scale==2 ? "@2x":"")+".png"
        try bitmap.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"build/Harbor.iconset/"+name))
    }
}
