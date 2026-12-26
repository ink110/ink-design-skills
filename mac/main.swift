import AppKit
import Foundation

// Lives in the menu bar. Only the web page initiates AI work.
final class Workshop: NSObject, NSApplicationDelegate {
    var status: NSStatusItem!
    var process: Process?
    var closing = false
    var ready = false
    let root = URL(string:"http://127.0.0.1:4871/")!
    let headless = CommandLine.arguments.contains("--quiet")
    func applicationDidFinishLaunching(_ notification: Notification) {
        status = NSStatusBar.system.statusItem(withLength:NSStatusItem.squareLength)
        status.button?.image = NSImage(systemSymbolName:"rectangle.and.pencil.and.ellipsis", accessibilityDescription:"Ink Design Skills") ?? NSImage(systemSymbolName:"pencil.circle", accessibilityDescription:"Ink Design Skills")
        status.button?.toolTip = "Ink Design Skills"
        let menu = NSMenu()
        menu.addItem(withTitle:"新建 AI 评审", action:#selector(startReview), keyEquivalent:"n").target=self
        menu.addItem(withTitle:"打开首页", action:#selector(home), keyEquivalent:"").target=self
        menu.addItem(.separator())
        menu.addItem(withTitle:"退出 Ink Design Skills", action:#selector(stop), keyEquivalent:"q").target=self
        status.menu = menu
        let candidates = ["/usr/local/bin/node","/opt/homebrew/bin/node","/Applications/ChatGPT.app/Contents/Resources/node"]
        guard let node=candidates.first(where:FileManager.default.isExecutableFile(atPath:)),let dir=Bundle.main.resourceURL?.appendingPathComponent("workbench") else { return error("请安装 Node.js 或包含 Node.js 的 ChatGPT 桌面版。") }
        let proc=Process()
        proc.currentDirectoryURL=dir
        proc.executableURL=URL(fileURLWithPath:node)
        proc.arguments=[dir.appendingPathComponent("review-server.js").path]
        proc.standardInput=FileHandle.nullDevice
        proc.standardError=FileHandle.nullDevice
        let pipe=Pipe()
        proc.standardOutput=pipe
        process=proc
        pipe.fileHandleForReading.readabilityHandler={ [weak self] handle in
            let result = handle.availableData
            guard !result.isEmpty else { handle.readabilityHandler=nil;return }
            if String(data:result,encoding:.utf8)?.contains("Ink Design Skills") == true {
                DispatchQueue.main.async {
                    self?.ready=true
                    if self?.headless == false { self?.home() }
                }
            }
        }
        proc.terminationHandler={ [weak self] proc in
            DispatchQueue.main.async {
                guard let self=self,!self.closing else {return}
                self.error("本地服务未启动或已退出。请检查 4871 端口是否已占用，然后重新打开应用。")
            }
        }
        do {try proc.run()} catch {self.error("无法启动工作台，请检查本机 Node.js。")}
    }
    func applicationShouldHandleReopen(_ sender:NSApplication, hasVisibleWindows flag:Bool)->Bool {
        if ready { home() }
        return true
    }
    @objc func home(){if ready {NSWorkspace.shared.open(root)}}
    @objc func startReview(){if ready {NSWorkspace.shared.open(URL(string:"#new",relativeTo:root)!.absoluteURL)}}
    @objc func stop(){NSApp.terminate(nil)}
    func applicationWillTerminate(_ notification:Notification){
        closing=true
        if let service=process,service.isRunning {service.terminate()}
    }
    func error(_ message:String){
        if !headless {
            let alert=NSAlert()
            alert.messageText="Ink Design Skills"
            alert.informativeText=message
            alert.runModal()
        }
        stop()
    }
}

let app=NSApplication.shared
let workshop=Workshop()
app.setActivationPolicy(.accessory)
app.delegate=workshop
app.run()
