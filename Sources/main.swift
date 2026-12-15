import AppKit
import WebKit
import Darwin
import UniformTypeIdentifiers

typealias Map = [String:Any]
let fm = FileManager.default
let home = fm.homeDirectoryForCurrentUser.path
let testing = CommandLine.arguments.contains("--smoke")
let live = CommandLine.arguments.contains("--live")
let appData = fm.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("Harbor")
let config = appData.appendingPathComponent("workspace.json")
let testRoot = fm.temporaryDirectory.appendingPathComponent("Harbor-"+UUID().uuidString)
let tmp = testRoot.appendingPathComponent("atlas-engine")
let env: [String:String] = {
    var e = ProcessInfo.processInfo.environment
    let root = home + "/.nvm/versions/node"
    let versions = ((try? fm.contentsOfDirectory(atPath:root)) ?? []).sorted{$0.compare($1,options:.numeric) == .orderedDescending}
    e["PATH"] = (versions.map{root+"/"+$0+"/bin"} + [home+"/homebrew/bin",home+"/.local/bin",home+"/.cargo/bin","/opt/homebrew/bin","/usr/local/bin",e["PATH"] ?? "", "/usr/bin:/bin:/usr/sbin:/sbin"]).filter{!$0.isEmpty}.joined(separator:":")
    e["TERM"]="xterm-256color"; e["COLORTERM"]="truecolor";e["LANG"]="en_US.UTF-8"
    return e
}()
func executable(_ name:String)->String? {
    for dir in env["PATH"]!.split(separator:":") {
        let p=String(dir)+"/"+name
        if fm.isExecutableFile(atPath:p) {return p}
    }
    return nil
}
struct Problem:LocalizedError {let text:String; init(_ t:String){text=t};var errorDescription:String?{text}}
final class Engine {
    var proc=Process(), input=Pipe(), output=Pipe()
    let writer=DispatchQueue(label:"harbor.rpc")
    var onReceive:((Any)->Void)?
    func start()throws {
        guard let path=executable("codex") else {throw Problem("Install the Codex CLI and reopen Harbor.")}
        proc.executableURL=URL(fileURLWithPath:path)
        proc.arguments=["app-server"];proc.environment=env
        proc.standardInput=input;proc.standardOutput=output;proc.standardError=FileHandle.nullDevice
        proc.currentDirectoryURL=testing ? tmp : fm.homeDirectoryForCurrentUser
        try proc.run()
        DispatchQueue.global(qos:.userInitiated).async { [self] in
            var buf=Data()
            while true {
                let chunk=output.fileHandleForReading.availableData
                if chunk.isEmpty {break}
                buf.append(chunk)
                while let n=buf.firstIndex(of:10) {
                    let line=buf[..<n];buf.removeSubrange(...n)
                    if let obj=try? JSONSerialization.jsonObject(with:line){onReceive?(obj)}
                }
            }
            onReceive?(["event":"disconnect"])
        }
    }
    func write(_ obj:Map) throws {
        let line=try JSONSerialization.data(withJSONObject:obj) + Data([10])
        writer.async { [self] in try? input.fileHandleForWriting.write(contentsOf:line) }
    }
    func stop(){try? input.fileHandleForWriting.close();if proc.isRunning{proc.terminate()}}
}
final class Shell {
    var task=Process()
    var master:FileHandle?
    let queue=DispatchQueue(label:"harbor.shell")
    func start(_ path:String, output:@escaping(String)->Void) throws {
        var m:Int32=0,s:Int32=0
        guard openpty(&m,&s,nil,nil,nil)==0 else{throw Problem("Could not create terminal")}
        let slave=FileHandle(fileDescriptor:s,closeOnDealloc:true)
        let handle=FileHandle(fileDescriptor:m,closeOnDealloc:true)
        master=handle
        task.executableURL=URL(fileURLWithPath:"/bin/zsh")
        task.arguments=["-l","-i"];task.environment=env
        task.currentDirectoryURL=URL(fileURLWithPath:path)
        task.standardOutput=slave;task.standardInput=slave;task.standardError=slave
        try task.run();try? slave.close()
        DispatchQueue.global().async {
            while true {
                var bytes=[UInt8](repeating:0,count:8192)
                let n=read(handle.fileDescriptor,&bytes,bytes.count)
                if n<=0 {break}
                output(Data(bytes.prefix(n)).base64EncodedString())
            }
            output("")
        }
    }
    func resize(_ cols:Int,_ rows:Int) {
        guard let h=master else{return}
        var size=winsize(ws_row:UInt16(clamping:rows),ws_col:UInt16(clamping:cols),ws_xpixel:0,ws_ypixel:0)
        _=ioctl(h.fileDescriptor,TIOCSWINSZ,&size)
    }
    func send(_ data:String){queue.async { [weak self] in try? self?.master?.write(contentsOf:Data(data.utf8)) }}
    func stop(){if task.isRunning{kill(task.processIdentifier,SIGHUP)};master=nil}
}
func projectFile(_ cwd:String,_ file:String)throws->URL {
    let root=URL(fileURLWithPath:cwd).standardizedFileURL.resolvingSymlinksInPath()
    let target=root.appendingPathComponent(file).standardizedFileURL.resolvingSymlinksInPath()
    guard !file.hasPrefix("/"), !file.split(separator:"/").contains(".."), target.path==root.path || target.path.hasPrefix(root.path+"/") else{throw Problem("File outside the open folder")}
    return target
}
func git(_ cwd:String,_ args:[String])throws->String {
    let p=Process(),pipe=Pipe()
    p.executableURL=URL(fileURLWithPath:"/usr/bin/git")
    p.arguments=["--no-pager","-c","color.ui=false"]+args;p.currentDirectoryURL=URL(fileURLWithPath:cwd)
    var e=env;e["GIT_LITERAL_PATHSPECS"]="1";e["GIT_TERMINAL_PROMPT"]="0";e["GIT_PAGER"]="cat";p.environment=e
    p.standardOutput=pipe;p.standardError=pipe;p.standardInput=FileHandle.nullDevice
    try p.run()
    var data=Data()
    while true {
        let chunk=pipe.fileHandleForReading.availableData
        if chunk.isEmpty {break}
        if data.count<3000000 {data.append(chunk)}
    }
    p.waitUntilExit()
    let t=String(decoding:data,as:UTF8.self)
    if p.terminationStatus != 0 {throw Problem(t)}
    if data.count>=3000000 {throw Problem("Git output exceeds 3 MB. Select a smaller change.")}
    return t
}
func work(_ cmd:String,_ a:Map)throws->Any {
    let cwd=a["cwd"] as? String ?? home, file=a["file"] as? String ?? ""
    let text=a["text"] as? String ?? ""
    switch cmd {
    case "files":
        let folder=try projectFile(cwd,file)
        let names=try fm.contentsOfDirectory(atPath:folder.path)
        return names.filter{![".git",".DS_Store"].contains($0)}.sorted().prefix(2000).map{ name ->Map in
            var dir:ObjCBool=false
            _=fm.fileExists(atPath:folder.appendingPathComponent(name).path,isDirectory:&dir)
            return ["name":name,"dir":dir.boolValue]
        }
    case "read","save":
        let url=try projectFile(cwd,file)
        let stat=try url.resourceValues(forKeys:[.isRegularFileKey,.fileSizeKey])
        guard stat.isRegularFile==true,(stat.fileSize ?? 0)<2000000 else {throw Problem("Select a text file under 2 MB.")}
        let data=try Data(contentsOf:url)
        guard let src=String(data:data,encoding:.utf8),!src.contains("\0") else {throw Problem("This file is not UTF-8 text.")}
        if cmd=="save" {
            guard src==a["original"] as? String else{throw Problem("File changed on disk. Reopen before saving.")}
            try text.write(to:url,atomically:true,encoding:.utf8);return true
        }
        return src
    case "status":return try git(cwd,["status","--porcelain=v1","-b","-z","--untracked-files=normal"])
    case "log":return try git(cwd,["log","-25","--pretty=format:%h %s · %ar"])
    case "diff":return try git(cwd,["diff","--no-ext-diff","--no-textconv"]+(a["staged"] as? Bool==true ? ["--cached"]:[])+["--"]+(file.isEmpty ? []:[file]))
    case "stage","unstage":
        guard !file.isEmpty else{throw Problem("No file selected")}
        return try git(cwd,(cmd=="stage" ? ["add"]:["restore","--staged"])+["--",file])
    case "commit":return try git(cwd,["commit","-m",text])
    case "worktrees":return try git(cwd,["worktree","list","--porcelain"])
    case "worktree":
        guard text.range(of:"^[a-zA-Z0-9][a-zA-Z0-9._-]{0,70}$",options:.regularExpression) != nil else{throw Problem("Choose a simple branch name.")}
        let dir=URL(fileURLWithPath:cwd).deletingLastPathComponent().appendingPathComponent(URL(fileURLWithPath:cwd).lastPathComponent+"-"+text)
        guard !fm.fileExists(atPath:dir.path) else {throw Problem("Worktree path already exists.")}
        _=try git(cwd,["worktree","add","-b",text,dir.path,"HEAD"]);return dir.path
    default:throw Problem("Unknown action")
    }
}

final class Harbor: NSObject, NSApplicationDelegate, WKScriptMessageHandlerWithReply, WKNavigationDelegate, NSWindowDelegate {
    var window:NSWindow!
    var view:WKWebView!
    let engine=Engine()
    var terminals=[String:Shell]()
    var busy=false
    var quitting=false
    let queue=DispatchQueue(label:"harbor.files",qos:.userInitiated)
    let resources=Bundle.main.resourceURL!
    func push(_ object:Any){
        DispatchQueue.main.async { [weak self] in
            self?.view?.callAsyncJavaScript("window.receive(data)", arguments:["data":object], in:nil,in:.page){ result in
                if testing,case .failure(let error)=result{print(error)}
            }
        }
    }
    @objc func command(_ sender:NSMenuItem){push(["event":"action","name":sender.representedObject!])}
    func menu(){
        let main=NSMenu()
        func group(_ name:String)->NSMenu {
            let menu=NSMenu(title:name)
            let item=main.addItem(withTitle:name,action:nil,keyEquivalent:"")
            item.submenu=menu
            return menu
        }
        func item(_ menu:NSMenu,_ title:String,_ key:String,_ name:String){
            let i=menu.addItem(withTitle:title,action:#selector(command(_:)),keyEquivalent:key)
            i.target=self;i.representedObject=name
        }
        let app=group("Harbor")
        app.addItem(withTitle:"About Harbor",action:#selector(NSApplication.orderFrontStandardAboutPanel(_:)),keyEquivalent:"")
        item(app,"Settings…",",","settings")
        app.addItem(.separator())
        app.addItem(withTitle:"Hide Harbor",action:#selector(NSApplication.hide(_:)),keyEquivalent:"h")
        app.addItem(withTitle:"Quit Harbor",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        let file=group("File")
        item(file,"New Thread","n","new"); item(file,"Open Project…","o","folder")
        item(file,"Save File","s","save");item(file,"Export Conversation…","E","export")
        file.addItem(withTitle:"Close",action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
        let edit=group("Edit")
        for (name,key,action) in [("Undo","z","undo:"),("Redo","Z","redo:"),("Cut","x","cut:"),("Copy","c","copy:"),("Paste","v","paste:"),("Select All","a","selectAll:")] {
            edit.addItem(withTitle:name,action:Selector(action),keyEquivalent:key)
        }
        item(edit,"Search Threads","f","search")
        let views=group("View")
        for (title,key,name) in [("Commands","k","palette"),("Sidebar","b","sidebar"),("Terminal","j","terminal"),("Files","1","files"),("Changes","2","changes"),("Notes","3","notes"),("Activity","4","board"),("Refresh","r","refresh")] {item(views,title,key,name)}
        let win=group("Window")
        win.addItem(withTitle:"Minimize",action:#selector(NSWindow.miniaturize(_:)),keyEquivalent:"m")
        win.addItem(withTitle:"Zoom",action:#selector(NSWindow.zoom(_:)),keyEquivalent:"")
        NSApp.windowsMenu=win;NSApp.mainMenu=main
    }
    func applicationDidFinishLaunching(_ notification:Notification){
        signal(SIGPIPE,SIG_IGN);if testing{setbuf(stdout,nil);print("Startup")}
        if testing {
            try! fm.createDirectory(at:tmp,withIntermediateDirectories:true)
            _=try! git(tmp.path,["init","-q"])
            try! "hello".write(to:tmp.appendingPathComponent("demo.txt"),atomically:true,encoding:.utf8)
        }
        menu()
        let cfg=WKWebViewConfiguration()
        cfg.websiteDataStore = .nonPersistent()
        if testing{
            let src="""
            window.addEventListener('error', e=>webkit.messageHandlers.host.postMessage({cmd:'test',a:{text:'Web error '+(e.message||e.target.src)+' '+e.lineno}}),true)
            window.addEventListener('securitypolicyviolation',e=>webkit.messageHandlers.host.postMessage({cmd:'test',a:{text:'CSP '+e.blockedURI}}))
            """
            cfg.userContentController.addUserScript(WKUserScript(source:src,injectionTime:.atDocumentStart,forMainFrameOnly:true))
        }
        cfg.userContentController.addScriptMessageHandler(self,contentWorld:.page,name:"host")
        let screen=NSScreen.main?.visibleFrame ?? NSRect(x:0,y:0,width:1440,height:900)
        let size=NSRect(x:0,y:0,width:min(1280,screen.width-48),height:min(820,screen.height-46))
        window=NSWindow(contentRect:size,styleMask:[.titled,.closable,.miniaturizable,.resizable,.fullSizeContentView],backing:.buffered,defer:false)
        window.title="Harbor";window.titleVisibility = .hidden;window.titlebarAppearsTransparent=true
        window.delegate=self;window.minSize=NSSize(width:900,height:600);window.isReleasedWhenClosed=false
        window.center();if !testing {_=window.setFrameAutosaveName("HarborMain")}
        view=WKWebView(frame:size,configuration:cfg);view.navigationDelegate=self
        view.underPageBackgroundColor = .windowBackgroundColor
        window.contentView=view
        engine.onReceive={ [weak self] in self?.push($0) }
        view.loadFileURL(resources.appendingPathComponent("index.html"),allowingReadAccessTo:resources)
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps:true)
        if testing {DispatchQueue.main.asyncAfter(deadline:.now()+100){print("TEST TIMEOUT");self.shutdown();exit(2)}}
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping (WKNavigationActionPolicy)->Void){
        if testing{print("navigation",action.request.url as Any,action.targetFrame?.isMainFrame as Any,action.navigationType.rawValue)}
        decisionHandler(action.request.url?.isFileURL==true && action.request.url?.path==resources.appendingPathComponent("index.html").path && action.targetFrame?.isMainFrame==true && action.navigationType == .other ? .allow:.cancel)
    }
    func userContentController(_ userContentController:WKUserContentController,didReceive message:WKScriptMessage,replyHandler done:@escaping (Any?,String?)->Void) {
        guard message.frameInfo.isMainFrame,let obj=message.body as? Map,let cmd=obj["cmd"] as? String else{done(nil,"Invalid command");return}
        let a=obj["a"] as? Map ?? [:], path=a["cwd"] as? String ?? home, text=a["text"] as? String ?? ""
        do {
            switch cmd{
            case "boot":
                var state=Map()
                if !testing,let data=try? Data(contentsOf:config){state=(try? JSONSerialization.jsonObject(with:data)) as? Map ?? [:]}
                try engine.start()
                done(["state":state,"home":testing ? tmp.path:home,"testing":testing,"live":live,"cli":executable("codex") ?? ""],nil);return
            case "rpc":try engine.write(a)
            case "busy":busy=a["busy"] as? Bool ?? false
            case "persist":
                if !testing {
                    try fm.createDirectory(at:appData,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
                    try JSONSerialization.data(withJSONObject:a).write(to:config,options:.atomic)
                    try fm.setAttributes([.posixPermissions:0o600],ofItemAtPath:config.path)
                }
            case "folder","attach":
                let panel=NSOpenPanel();panel.canChooseFiles=cmd=="attach";panel.canChooseDirectories=cmd=="folder"
                panel.allowsMultipleSelection=cmd=="attach";panel.directoryURL=URL(fileURLWithPath:path)
                panel.beginSheetModal(for:window){r in done(r == .OK ? panel.urls.map{$0.path}:[],nil)};return
            case "copy":NSPasteboard.general.clearContents();NSPasteboard.general.setString(text,forType:.string)
            case "reveal":NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath:path)])
            case "external":
                guard let url=URL(string:text),["http","https"].contains(url.scheme),url.host != nil else{throw Problem("Invalid link")}
                NSWorkspace.shared.open(url)
            case "export":
                let panel=NSSavePanel();panel.nameFieldStringValue="Harbor.md"
                panel.beginSheetModal(for:window){r in
                    do{if r == .OK,let url=panel.url {try text.write(to:url,atomically:true,encoding:.utf8)};done(true,nil)}
                    catch{done(nil,error.localizedDescription)}
                };return
            case "shell":
                if terminals[path]==nil {
                    let sh=Shell()
                    try sh.start(path){ [weak self,weak sh] data in
                        DispatchQueue.main.async {
                            guard let self=self, self.terminals[path] === sh else{return}
                            if data.isEmpty {self.terminals.removeValue(forKey:path)}
                            self.push(["event":"shell","cwd":path,"data":data])
                        }
                    }
                    terminals[path]=sh
                }
            case "input":terminals[path]?.send(text)
            case "size":terminals[path]?.resize(a["cols"] as? Int ?? 80,a["rows"] as? Int ?? 24)
            case "end":terminals.removeValue(forKey:path)?.stop()
            case "badge":NSApp.dockTile.badgeLabel=text.isEmpty ? nil:text
            case "test" where testing:
                print(text)
                if a["end"] != nil {shutdown();exit(a["end"] as? Int32 ?? (text.hasPrefix("PASS") ? 0:1))}
            case "snapshot" where testing:
                view.takeSnapshot(with:nil){image,_ in
                    if let data=image?.tiffRepresentation,let png=NSBitmapImageRep(data:data)?.representation(using:.png,properties:[:]){
                        try? png.write(to:URL(fileURLWithPath:FileManager.default.currentDirectoryPath).appendingPathComponent("preview.png"))
                    }
                    done(true,nil)
                };return
            default:
                queue.async {
                    do{let v=try work(cmd,a);DispatchQueue.main.async{done(v,nil)}}
                    catch{DispatchQueue.main.async{done(nil,error.localizedDescription)}}
                };return
            }
            done(true,nil)
        }catch{done(nil,error.localizedDescription)}
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool{true}
    func windowShouldClose(_ sender:NSWindow)->Bool{confirmQuit()}
    func confirmQuit()->Bool{
        if quitting || (!busy && terminals.isEmpty){return true}
        let alert=NSAlert();alert.messageText="Quit Harbor?"
        alert.informativeText="This will close open terminals, interrupt active tasks and discard unsaved edits."
        alert.addButton(withTitle:"Stay");alert.addButton(withTitle:"Quit")
        quitting=alert.runModal() == .alertSecondButtonReturn;return quitting
    }
    func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply{confirmQuit() ? .terminateNow:.terminateCancel}
    func shutdown(){engine.stop();terminals.values.forEach{$0.stop()};if testing{try? fm.removeItem(at:testRoot)}}
    func applicationWillTerminate(_ notification:Notification){shutdown()}
}
let application=NSApplication.shared
let delegate=Harbor()
application.setActivationPolicy(.regular);application.delegate=delegate
application.run()
