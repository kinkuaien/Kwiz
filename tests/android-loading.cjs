// Run the Activity's loading and frame callbacks with a controlled clock and fake system views.
const {execFileSync}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const raw=fs.readFileSync(path.join(__dirname,'../android/src/app/kwiz/personal/MainActivity.java'),'utf8')
function method(from,to){
 const start=raw.indexOf(from),end=raw.indexOf(to,start+from.length)
 assert(start>=0&&end>start,from)
 return raw.slice(start,end)
}
const source=`import java.util.*;
class LoadingTest {
  static class Build {static class VERSION {static int SDK_INT=34;}}
  static class WindowInsets {static class Type {static int ime(){return 1;}}}
  static class View {
    static int VISIBLE=0,GONE=8,INVISIBLE=4,IMPORTANT_FOR_ACCESSIBILITY_AUTO=0,IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS=4;
    int visibility,access;
    String text;
    void setText(String t){text=t;}
    void setVisibility(int v){visibility=v;}
    void setImportantForAccessibility(int v){access=v;}
    void clearFocus(){}
  }
  static class Handler {
    long now;
    TreeMap<Long,Runnable> events=new TreeMap<>();
    void removeCallbacksAndMessages(Object target){events.clear();}
    void postDelayed(Runnable task,int delay){events.put(now+delay,task);}
    void advance(long ms){
      long end=now+ms;
      while(!events.isEmpty()&&events.firstKey()<=end){
        now=events.firstKey();events.pollFirstEntry().getValue().run();
      }
      now=end;
    }
  }
  static class WebView extends View {
    static abstract class VisualStateCallback {public abstract void onComplete(long step);}
    String url;int stopped;Runnable paint;
    void loadUrl(String target){url=target;}
    void stopLoading(){stopped++;}
    void clearHistory(){}
    void postOnAnimation(Runnable event){event.run();}
    void postVisualStateCallback(long id,VisualStateCallback cb){paint=()->cb.onComplete(id);}
  }
  static class CookieManager {
    static CookieManager getInstance(){return new CookieManager();}
    void flush(){}
  }
  static class Bitmap {}
  static class WebMessagePort {}
  String CLOUD="cloud",LOCAL="local";
  Handler main=new Handler();
  View detail=new View(),local=new View(),retry=new View(),progress=new View(),status=new View(),cover=new View();
  boolean localMode,ready,failed,imeOpen,hidden;
  int epoch;
  WebView browser;
  WebMessagePort port;
  void createWebView(){browser=new WebView();}
  View cover(){return cover;}
  LoadingTest getWindow(){return this;}
  LoadingTest getInsetsController(){return this;}
  void hide(int type){hidden=true;}
  void closeChannel(){port=null;}
  void syncInsets(){}
  ${method('private void open(boolean offline)','private void syncInsets()')}
  ${method('private void reveal()','@SuppressLint("SetJavaScriptEnabled")')}
  ${method('public void onPageStarted(WebView','@Override public void onReceivedError')}
  void check(boolean ok,String name){if(!ok)throw new AssertionError(name);}
  void run(){
    open(false);
    onPageStarted(browser,CLOUD,null);
    main.advance(2499);check(local.visibility==View.GONE,"early fallback");
    main.advance(1);check(local.visibility==View.VISIBLE,"slow fallback");
    port=new WebMessagePort();
    reveal();
    check(cover.visibility==View.VISIBLE&&!ready,"wait for first rendered frame");
    browser.paint.run();
    check(ready&&cover.visibility==View.GONE&&main.events.isEmpty(),"cancel startup timers");
    main.advance(22499);
    imeOpen=true;
    onPageStarted(browser,CLOUD,null);
    main.advance(1);
    check(!failed&&hidden&&!ready&&cover.visibility==View.VISIBLE,"login at second 25");
    main.advance(6000);
    port=new WebMessagePort();reveal();browser.paint.run();
    check(ready&&cover.visibility==View.GONE,"login after original deadline");
    onPageStarted(browser,CLOUD,null);
    port=new WebMessagePort();reveal();
    Runnable old=browser.paint;
    open(true);old.run();onPageStarted(browser,CLOUD,null);
    check(!ready&&localMode&&cover.visibility==View.VISIBLE,"stale frame after mode switch");
    main.advance(11999);
    check(!failed&&local.visibility==View.GONE,"local timeout too early");
    main.advance(1);
    check(failed&&retry.visibility==View.VISIBLE,"local timeout");
    open(false);main.advance(25000);
    check(failed&&local.visibility==View.VISIBLE&&browser.visibility==View.INVISIBLE,"cloud timeout");
    open(true);port=new WebMessagePort();reveal();browser.paint.run();main.advance(40000);
    check(ready&&!failed&&cover.visibility==View.GONE,"local retry");
  }
  public static void main(String[] args){new LoadingTest().run();}
}`
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'kwiz-android-test-'))
try{
 fs.writeFileSync(path.join(tmp,'LoadingTest.java'),source)
 execFileSync('javac',['-encoding','UTF-8','LoadingTest.java'],{cwd:tmp})
 execFileSync('java',['-cp',tmp,'LoadingTest'],{cwd:tmp})
 console.log('✓ Android 原加载方法通过慢网、首帧遮罩、临近超时时登录、旧画面晚到、断网与重试')
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
