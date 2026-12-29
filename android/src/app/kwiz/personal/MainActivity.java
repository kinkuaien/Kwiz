package app.kwiz.personal;

import android.annotation.SuppressLint;
import android.app.*;
import android.content.*;
import android.content.res.Configuration;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.util.Base64;
import android.util.TypedValue;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.JSONObject;

/** One WebView and data store per installation. Navigation and exports are origin-bound. */
public final class MainActivity extends Activity {
    private static final String CLOUD = "https://kwiz.example.invalid/";
    private static final String LOCAL = "https://appassets.androidplatform.net/Kwiz.html";
    private static final int IMPORT = 71, EXPORT = 72;
    private final Handler main = new Handler(Looper.getMainLooper());
    private FrameLayout canvas;
    private WebView browser;
    private WebMessagePort port;
    private LinearLayout overlay;
    private TextView status, detail;
    private Button retry, local;
    private ProgressBar progress;
    private boolean localMode, failed, ready, dark, artwork, choosing;
    private int epoch;
    private boolean imeOpen;
    private String bridge;
    private ValueCallback<Uri[]> selected;
    private File download;
    private OutputStream buffer;
    private String filename;
    private int expected, written;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if(Build.VERSION.SDK_INT>=30){
            Window window=getWindow();
            window.setDecorFitsSystemWindows(false);
            WindowManager.LayoutParams flags=window.getAttributes();
            flags.layoutInDisplayCutoutMode=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            window.setAttributes(flags);
        }
        canvas=new FrameLayout(this);
        setContentView(canvas);
        if(Build.VERSION.SDK_INT>=30){
            canvas.setOnApplyWindowInsetsListener((v,wi)->{
                Insets bars=wi.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                Insets ime=wi.getInsets(WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,Math.max(bars.bottom,ime.bottom));
                boolean visible=ime.bottom>bars.bottom;
                if(visible!=imeOpen){imeOpen=visible;syncInsets();}
                return WindowInsets.CONSUMED;
            });
            canvas.requestApplyInsets();
        }
        makeOverlay();
        applyTheme((getResources().getConfiguration().uiMode&Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES,false);
        if(Build.VERSION.SDK_INT>=33){
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::back);
        }
        try { bridge=asset("bridge.js"); }
        catch(IOException error){ error("安装包不完整，请重新安装。");return; }
        open(state!=null&&state.getBoolean("local",false));
    }

    private String asset(String name)throws IOException {
        try(InputStream in=getAssets().open(name);ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] chunk=new byte[8192];int n;
            while((n=in.read(chunk))!=-1)out.write(chunk,0,n);
            return new String(out.toByteArray(),StandardCharsets.UTF_8);
        }
    }
    private int dp(int points){return Math.round(points*getResources().getDisplayMetrics().density);}
    private TextView label(int size){
        TextView v=new TextView(this);
        v.setTextSize(TypedValue.COMPLEX_UNIT_SP,size);
        v.setGravity(Gravity.CENTER);
        v.setPadding(0,dp(5),0,dp(5));
        return v;
    }
    private LinearLayout.LayoutParams item(int width,int height){
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(width,height);
        lp.setMargins(0,dp(4),0,dp(4));
        return lp;
    }
    private void makeOverlay(){
        overlay=new LinearLayout(this);
        overlay.setOrientation(LinearLayout.VERTICAL);
        overlay.setPadding(dp(22),dp(8),dp(22),dp(8));
        overlay.setGravity(Gravity.CENTER);
        ImageView mark=new ImageView(this);
        mark.setImageDrawable(getApplicationInfo().loadIcon(getPackageManager()));
        overlay.addView(mark,item(dp(78),dp(78)));
        status=label(20);
        status.setTypeface(Typeface.DEFAULT_BOLD);
        status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        overlay.addView(status,item(-1,-2));
        progress=new ProgressBar(this);
        overlay.addView(progress,item(dp(32),dp(32)));
        detail=label(14);
        overlay.addView(detail,item(-1,-2));
        retry=new Button(this);
        retry.setText("重新连接");
        GradientDrawable pill=new GradientDrawable();
        pill.setColor(0xff1058ca);pill.setCornerRadius(dp(30));
        retry.setBackground(pill);retry.setTextColor(Color.WHITE);
        retry.setOnClickListener(v->open(false));
        overlay.addView(retry,item(dp(188),dp(48)));
        local=new Button(this);
        local.setText("打开本地版");
        local.setBackgroundColor(Color.TRANSPARENT);
        local.setOnClickListener(v->open(true));
        overlay.addView(local,item(dp(188),dp(48)));
        ScrollView container=new ScrollView(this);
        container.setFillViewport(true);
        container.setClickable(true);
        container.addView(overlay);
        canvas.addView(container,new FrameLayout.LayoutParams(-1,-1));
    }
    private View cover(){return (View)overlay.getParent();}

    private void applyTheme(boolean night,boolean warm){
        dark=night;artwork=warm;
        int bg=warm?0xff211e19:night?0xff141923:0xfff0f4f9;
        canvas.setBackgroundColor(bg);
        cover().setBackgroundColor(bg);
        status.setTextColor(night?0xfff4f6fc:0xff1f2732);
        detail.setTextColor(night?0xffd6dce6:0xff4d5a68);
        local.setTextColor(night?0xffbcd7ff:0xff0b57d0);
        if(browser!=null)browser.setBackgroundColor(bg);
        Window w=getWindow();
        if(Build.VERSION.SDK_INT>=30){
            WindowInsetsController c=w.getInsetsController();
            int flags=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if(c!=null)c.setSystemBarsAppearance(night?0:flags,flags);
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(Color.TRANSPARENT);
            w.setNavigationBarContrastEnforced(false);
        }else{
            w.getDecorView().setSystemUiVisibility(night?0:View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
            w.setStatusBarColor(bg);
            w.setNavigationBarColor(bg);
        }
    }
    private static boolean entry(String url){return CLOUD.equals(url)||LOCAL.equals(url);}
    private void open(boolean offline){
        if(CLOUD.endsWith(".invalid/"))offline=true;
        if(browser==null)createWebView();
        browser.stopLoading();
        beginLoad(offline);
        browser.loadUrl(offline?LOCAL:CLOUD);
    }
    private void beginLoad(boolean offline){
        localMode=offline;ready=false;failed=false;
        int step=++epoch;
        main.removeCallbacksAndMessages(null);
        closeChannel();
        cover().setVisibility(View.VISIBLE);
        if(imeOpen&&Build.VERSION.SDK_INT>=30&&getWindow().getInsetsController()!=null)
            getWindow().getInsetsController().hide(WindowInsets.Type.ime());
        browser.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        browser.setVisibility(View.VISIBLE);
        browser.clearFocus();
        status.setText(offline?"正在打开本地题库":"正在连接 Kwiz");
        progress.setVisibility(View.VISIBLE);
        detail.setVisibility(View.GONE);
        retry.setVisibility(View.GONE);
        local.setVisibility(View.GONE);
        if(!offline)main.postDelayed(()->{
            if(step!=epoch||ready||failed)return;
            detail.setText("连接较慢，可以先做本地练习。\n本地进度与账号分开保存。");
            detail.setVisibility(View.VISIBLE);
            local.setVisibility(View.VISIBLE);
        },2500);
        main.postDelayed(()->{
            if(step==epoch&&!ready&&!failed){browser.stopLoading();error(null);}
        },offline?12000:25000);
    }
    private void error(String message){
        if(failed)return;
        failed=true;ready=false;
        main.removeCallbacksAndMessages(null);
        if(browser!=null)browser.setVisibility(View.INVISIBLE);
        cover().setVisibility(View.VISIBLE);
        progress.setVisibility(View.GONE);
        status.setText(localMode?"无法打开本地版":"暂时连不上私人云");
        detail.setText(message!=null?message:(localMode?"请检查系统 WebView 或重新安装。":"请检查网络，或先打开独立本地版。\n本地进度与账号分开保存。"));
        detail.setVisibility(View.VISIBLE);
        retry.setVisibility(View.VISIBLE);
        local.setVisibility(localMode?View.GONE:View.VISIBLE);
    }
    private void syncInsets(){
        if(port==null)return;
        boolean night=(getResources().getConfiguration().uiMode&Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES;
        port.postMessage(new WebMessage(night?"dark":"light"));
        port.postMessage(new WebMessage(imeOpen?"keyboard-open":"keyboard-closed"));
    }
    private void reveal(){
        if(failed||browser==null)return;
        final WebView view=browser;
        final WebMessagePort channel=port;
        syncInsets();
        // Page load can finish before a renderer has replaced its previous error page.
        view.postVisualStateCallback(epoch,new WebView.VisualStateCallback(){
            @Override public void onComplete(long step){
                if(step!=epoch||channel!=port||view!=browser||failed)return;
                ready=true;
                main.removeCallbacksAndMessages(null);
                view.clearHistory();
                view.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
                view.postOnAnimation(()->{
                    if(step==epoch&&view==browser&&channel==port&&!failed)cover().setVisibility(View.GONE);
                });
                CookieManager.getInstance().flush();
            }
        });
    }
    @SuppressLint("SetJavaScriptEnabled")
    private void createWebView(){
        browser=new WebView(this);
        canvas.addView(browser,0,new FrameLayout.LayoutParams(-1,-1));
        WebSettings prefs=browser.getSettings();
        prefs.setJavaScriptEnabled(true);
        prefs.setDomStorageEnabled(true);
        prefs.setAllowFileAccess(false);
        prefs.setAllowContentAccess(false);
        prefs.setJavaScriptCanOpenWindowsAutomatically(false);
        prefs.setSupportMultipleWindows(false);
        prefs.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        prefs.setSafeBrowsingEnabled(true);
        prefs.setCacheMode(WebSettings.LOAD_NO_CACHE);
        prefs.setBuiltInZoomControls(true);
        prefs.setDisplayZoomControls(false);
        prefs.setUseWideViewPort(true);
        prefs.setMediaPlaybackRequiresUserGesture(true);
        String tag=getPackageName().endsWith(".hd")?"KwizHD/":"KwizAndroid/";
        prefs.setUserAgentString(prefs.getUserAgentString()+" "+tag+"@VERSION@");
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(browser,false);
        browser.setWebViewClient(new Client());
        browser.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(view!=browser||!entry(view.getUrl())||selected!=null)return false;
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                boolean images=false;
                for(String type:params.getAcceptTypes())if(type.startsWith("image/"))images=true;
                pick.setType(images?"image/*":"*/*");
                pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                selected=callback;
                try {startActivityForResult(pick,IMPORT);}
                catch(ActivityNotFoundException e){callback.onReceiveValue(null);selected=null;note("未找到文件选择器");}
                return true;
            }
        });
    }
    private final class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
            String target=request.getUrl().toString();
            return !request.isForMainFrame()||!(localMode?LOCAL:CLOUD).equals(target);
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
            Uri uri=request.getUrl();
            if(LOCAL.equals(uri.toString())&&request.isForMainFrame()){
                try {
                    return new WebResourceResponse("text/html","UTF-8",200,"OK",
                        Collections.singletonMap("Cache-Control","no-store"),getAssets().open("Kwiz.html"));
                } catch(IOException ignored) { }
            }
            if("https".equals(uri.getScheme())&&Uri.parse(CLOUD).getAuthority().equals(uri.getAuthority()))return null;
            return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,null);
        }
        @Override public void onPageStarted(WebView view,String url,Bitmap icon){
            if(view!=browser||failed||!(localMode?LOCAL:CLOUD).equals(url))return;
            // A successful login, logout or restore also reloads the document.
            // It gets its own timeout. An earlier deadline must never stop it.
            if(ready)beginLoad(localMode);
            else closeChannel();
        }
        @Override public void onReceivedError(WebView view,WebResourceRequest req,WebResourceError err){
            if(view==browser&&req.isForMainFrame()&&(localMode?LOCAL:CLOUD).equals(req.getUrl().toString()))error(null);
        }
        @Override public void onReceivedHttpError(WebView view,WebResourceRequest req,WebResourceResponse res){
            if(view==browser&&req.isForMainFrame()&&(localMode?LOCAL:CLOUD).equals(req.getUrl().toString()))error(null);
        }
        @Override public void onPageFinished(WebView view,String url){
            if(view!=browser||failed||!(localMode?LOCAL:CLOUD).equals(url)||!url.equals(view.getUrl()))return;
            final int step=epoch;
            view.evaluateJavascript(bridge,ok->{
                if(step!=epoch||view!=browser||!url.equals(view.getUrl())||failed)return;
                if(!"true".equals(ok)){error("没有正确载入题库，请更新 Android 系统 WebView 后重试。");return;}
                if(port!=null)return;
                WebMessagePort[] pair=view.createWebMessageChannel();
                port=pair[0];
                port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
                    @Override public void onMessage(WebMessagePort from,WebMessage data){
                        if(from==port&&browser==view&&url.equals(view.getUrl())&&!failed)receive(data.getData());
                    }
                });
                view.postWebMessage(new WebMessage("kwiz-bridge-v1",new WebMessagePort[]{pair[1]}),
                        Uri.parse(url).buildUpon().path("").build());
            });
        }
        @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail details){
            if(view==browser){
                closeChannel();
                canvas.removeView(view);
                view.destroy();
                browser=null;
                error("页面已暂停，请重新打开题库。");
            }
            return true;
        }
    }

    private void note(String text){
        Toast.makeText(this,text,Toast.LENGTH_SHORT).show();
    }
    private void closeChannel(){
        if(port!=null){port.close();port=null;}
        if(!choosing)cancelExport();
        if(selected!=null){selected.onReceiveValue(null);selected=null;}
    }
    private void receive(String message){
        if(message==null||message.length()>270000)return;
        try {
            JSONObject obj=new JSONObject(message);
            switch(obj.getString("kind")){
                case "ready":reveal();break;
                case "theme":applyTheme(obj.optBoolean("dark"),obj.optBoolean("artwork"));break;
                case "switch":if(ready&&!choosing&&selected==null)open(!localMode);break;
                case "begin":
                    if(!ready||choosing)return;
                    cancelExport();
                    filename=obj.getString("name");
                    int n=obj.getInt("size");
                    if(!filename.matches("[^/\\\\\\p{Cntrl}]{1,150}\\.(json|md|xlsx|csv)")||n<1||n>64*1024*1024)
                        throw new IOException();
                    expected=n;
                    download=File.createTempFile("kwiz-export-",".tmp",getCacheDir());
                    buffer=new BufferedOutputStream(new FileOutputStream(download));
                    break;
                case "chunk":
                    if(buffer==null)return;
                    byte[] bytes=Base64.decode(obj.getString("data"),Base64.NO_WRAP);
                    if(bytes.length>192*1024||written+bytes.length>expected)throw new IOException();
                    buffer.write(bytes);written+=bytes.length;
                    break;
                case "finish":
                    if(buffer==null)return;
                    buffer.close();buffer=null;
                    if(written!=expected)throw new IOException();
                    String mime=filename.endsWith(".json")?"application/json":filename.endsWith(".csv")?"text/csv":
                            filename.endsWith(".md")?"text/markdown":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
                    Intent picker=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                    picker.setType(mime);
                    picker.putExtra(Intent.EXTRA_TITLE,filename);
                    startActivityForResult(picker,EXPORT);
                    choosing=true;
                    break;
                case "cancel":if(!choosing)cancelExport();break;
            }
        }catch(Exception e){
            if(!choosing)cancelExport();
            note("未能导出，请检查可用空间后重试");
        }
    }
    private void cancelExport(){
        if(buffer!=null){try{buffer.close();}catch(IOException ignored){}}
        if(download!=null)download.delete();
        download=null;buffer=null;written=0;expected=0;filename=null;
    }
    private static boolean content(Uri uri){return uri!=null&&"content".equals(uri.getScheme());}
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        if(request==IMPORT&&selected!=null){
            ArrayList<Uri> files=new ArrayList<>();
            if(content(uri))files.add(uri);
            else if(result==RESULT_OK&&data!=null&&data.getClipData()!=null){
                ClipData clip=data.getClipData();
                for(int i=0;i<clip.getItemCount();i++){
                    Uri item=clip.getItemAt(i).getUri();
                    if(content(item))files.add(item);
                }
            }
            ValueCallback<Uri[]> callback=selected;selected=null;
            callback.onReceiveValue(files.isEmpty()?null:files.toArray(new Uri[0]));
        }else if(request==EXPORT){
            choosing=false;
            if(download==null||!content(uri)){cancelExport();return;}
            final File file=download;
            download=null;
            cancelExport();
            new Thread(()->{
                boolean success=false;
                try(InputStream in=new FileInputStream(file);OutputStream out=getContentResolver().openOutputStream(uri,"w")){
                    if(out==null)throw new IOException();
                    byte[] chunk=new byte[32768];int len;
                    while((len=in.read(chunk))!=-1)out.write(chunk,0,len);
                    out.flush();success=true;
                }catch(Exception ignored){success=false;}
                finally {file.delete();}
                final boolean saved=success;
                runOnUiThread(()->{
                    if(!isDestroyed())note(saved?"文件已保存":"没有保存成功，请重新选择位置");
                });
            },"KwizExport").start();
        }
    }

    private void back(){
        if(!ready||browser==null||port==null){moveTaskToBack(true);return;}
        final int step=epoch;
        browser.evaluateJavascript("window.kwizAndroid&&window.kwizAndroid.systemBack()===true",handled->{
            if(step==epoch&&!isDestroyed()&&!"true".equals(handled))moveTaskToBack(true);
        });
    }
    @Override public void onBackPressed(){back();}
    @Override public void onConfigurationChanged(Configuration configuration){
        super.onConfigurationChanged(configuration);
        canvas.requestApplyInsets();
        if(!ready)applyTheme((configuration.uiMode&Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES,false);
        else {applyTheme(dark,artwork);syncInsets();}
    }
    @Override protected void onSaveInstanceState(Bundle state){
        state.putBoolean("local",localMode);
        super.onSaveInstanceState(state);
    }
    @Override protected void onResume(){
        super.onResume();
        if(browser!=null)browser.onResume();
    }
    @Override protected void onPause(){
        if(browser!=null)browser.onPause();
        super.onPause();
    }
    @Override protected void onStop(){
        CookieManager.getInstance().flush();
        super.onStop();
    }
    @Override protected void onDestroy(){
        ++epoch;
        main.removeCallbacksAndMessages(null);
        closeChannel();
        cancelExport();
        if(browser!=null){canvas.removeView(browser);browser.destroy();browser=null;}
        super.onDestroy();
    }
}
