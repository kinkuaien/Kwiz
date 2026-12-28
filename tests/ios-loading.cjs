// Controller-level smoke test. Recompile Kwiz.swift's actual loading methods
// with Foundation and in-memory UIKit / WebKit stand-ins, without a simulator.
// No HTTP requests. A device is still needed to verify view layout and system UI.
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const source=fs.readFileSync(path.resolve(__dirname,'../ios/Kwiz.swift'),'utf8')
function section(from,to){
  const start=source.indexOf(from),end=source.indexOf(to,start)
  assert(start>=0&&end>start,'Locate Swift controller section '+from)
  return source.slice(start,end)
}
const taps=source.split('\n').filter(line=>/^\s*(retry|local)\.addAction/.test(line))
assert.equal(taps.length,2)
const test=`
import Foundation
struct UIAction {
    let block: (Int)->Void
    init(_ action: @escaping (Int)->Void) { block=action }
}
enum Event { case touchUpInside, screenChanged }
enum UIAccessibility {
    static func post(notification:Event,argument:Control){}
}
final class Control {
    var isHidden=false, animating=false
    var text: String?
    var action: UIAction?
    func startAnimating(){ animating=true }
    func stopAnimating(){ animating=false }
    func addAction(_ block:UIAction, for event:Event){ action=block }
    func tap(){ precondition(!isHidden); action!.block(0) }
}
struct WKNavigation {}
struct WKNavigationResponse { let isForMainFrame:Bool; let response:URLResponse }
enum WKNavigationResponsePolicy { case cancel, allow }
final class WKWebView {
    var url: URL?, accessibilityElementsHidden=false, isLoading=false, renders=true
    func load(_ request: URLRequest){ url=request.url; isLoading=true }
    func loadFileURL(_ file:URL,allowingReadAccessTo:URL){ url=file; isLoading=true }
    func stopLoading(){ isLoading=false }
    func evaluateJavaScript(_ source:String, completion: (Any?,Error?)->Void){ completion(renders,nil) }
}
final class Controller {
    let entry=URL(fileURLWithPath:"/test/Kwiz.html")
    ${section('let cloud =','var browser:')}
    let loading=Control(),spinner=Control(),status=Control(),detail=Control(),retry=Control(),local=Control()
    let browser=WKWebView()
    ${section('private var slowLoad:','private var pending:')}
    func updateInsets(){}
    ${section('private func beginLoad(', 'func webView(_ view: WKWebView, createWebViewWith')}
    ${section('func webView(_ webView: WKWebView, didStartProvisionalNavigation', 'private func updateInsets()')}
    func exercise(){
        ${taps.join('\n')}
        openCloud()
        precondition(browser.url==cloud && retry.isHidden && local.isHidden && spinner.animating)
        slowLoad!.perform()
        precondition(!local.isHidden && !detail.isHidden && retry.isHidden)
        let lateTimeout=timeout!
        local.tap()
        lateTimeout.perform()
        webView(browser,didFailProvisionalNavigation:nil,withError:URLError(.cancelled))
        precondition(browser.url==entry && requestedLocal && !showingError)
        browser.stopLoading()
        webView(browser,didFinish:nil)
        precondition(loading.isHidden && !browser.accessibilityElementsHidden && !spinner.animating)
        openCloud()
        webView(browser,didFailProvisionalNavigation:nil,withError:URLError(.notConnectedToInternet))
        precondition(showingError && !local.isHidden && !retry.isHidden && !spinner.animating)
        retry.tap()
        precondition(browser.url==cloud && !showingError && retry.isHidden)
        timeout!.perform()
        precondition(!browser.isLoading && showingError && !local.isHidden)
        local.tap()
        timeout!.perform()
        precondition(showingError && !retry.isHidden && !local.isHidden)
        local.tap()
        slowLoad!.perform()
        precondition(!retry.isHidden && !detail.isHidden && !loading.isHidden)
        showPage(cloud)
        precondition(!loading.isHidden)
        showPage(entry)
        precondition(loading.isHidden && requestedLocal)
        webView(browser,didStartProvisionalNavigation:nil)
        precondition(!loading.isHidden && requestedLocal)
        timeout!.perform()
        precondition(showingError && !retry.isHidden && !local.isHidden)
        retry.tap()
        let response=HTTPURLResponse(url:cloud,statusCode:503,httpVersion:nil,headerFields:["Content-Type":"text/html"])!
        var action: WKNavigationResponsePolicy?
        webView(browser,decidePolicyFor:WKNavigationResponse(isForMainFrame:true,response:response)){ action=$0 }
        precondition(action == .cancel && showingError)
        retry.tap()
        browser.renders=false
        browser.stopLoading()
        webView(browser,didFinish:nil)
        precondition(showingError && !loading.isHidden)
        retry.tap()
        browser.renders=true
        browser.stopLoading()
        webView(browser,didFinish:nil)
        precondition(loading.isHidden && !spinner.animating && !showingError && !browser.accessibilityElementsHidden)
        precondition(trusted(cloud) && trusted(entry) && !trusted(nil))
        precondition(!trusted(URL(string:"https://example.invalid/")) && !trusted(cloud.appendingPathComponent("other")))
        precondition(!trusted(URL(fileURLWithPath:"/test/Other.html")))
        print("✓ Swift 加载逻辑通过，包含慢网、切换本地、取消旧请求、断网重试、超时、异常响应、空白页与恢复")
    }
}
let scene=Controller()
scene.exercise()
`
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'kwiz-swift-check-'))
try{
  const file=path.join(temp,'main.swift'),binary=path.join(temp,'check')
  fs.writeFileSync(file,test)
  execFileSync('xcrun',['--sdk','macosx','swiftc','-warnings-as-errors',file,'-o',binary],{stdio:'inherit'})
  execFileSync(binary,[],{stdio:'inherit',cwd:temp,timeout:15000})
}finally{fs.rmSync(temp,{recursive:true,force:true})}
