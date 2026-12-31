package uz.elmir.shabash;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.FrameLayout;
import android.view.WindowInsets;
import android.os.Build;
import java.io.*;
import java.util.*;

public final class MainActivity extends Activity {
    private static final String BASE="https://appassets.androidplatform.net";
    private static final String CAMERA="android.permission.CAMERA";
    private WebView view;
    private Updates updates;
    private InputStream asset(String path) throws IOException {
        return updates==null ? getAssets().open(path) : updates.asset(path);
    }
    private PermissionRequest pending;
    private ValueCallback<Uri[]> picker;

    private boolean local(Uri uri){
        return "https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getAuthority());
    }

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        FrameLayout frame=new FrameLayout(this);
        frame.setBackgroundColor(0xff180904);
        view=new WebView(this);
        view.setBackgroundColor(0xff180904);
        frame.addView(view,-1,-1);
        if(Build.VERSION.SDK_INT>=35){
            frame.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets s=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(s.left,s.top,s.right,s.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        WebSettings settings=view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(false);
        try {
            updates=new Updates(getApplicationContext(), ()->runOnUiThread(()->{
                if (!isFinishing() && !isDestroyed()) recreate();
            }));
            view.addJavascriptInterface(updates, "ShabashUpdates");
        } catch (Exception ignored) { /* Bundled assets still work offline. */ }
        view.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView web,WebResourceRequest req){
                Uri uri=req.getUrl();
                if(!local(uri))return null;
                String path=uri.getPath().substring(1);
                if(path.isEmpty())path="index.html";
                String type=(path.endsWith(".js")||path.endsWith(".mjs"))?"application/javascript":path.endsWith(".css")?"text/css":path.endsWith(".webp")?"image/webp":path.endsWith(".webmanifest")?"application/manifest+json":"text/html";
                try{
                    if(!path.matches("[a-zA-Z0-9_./-]+")||path.contains(".."))throw new IOException();
                    Map<String,String> headers = new HashMap<>();
                    headers.put("Cache-Control","no-store");
                    headers.put("Content-Security-Policy","frame-src 'none'; object-src 'none'; base-uri 'none'; script-src 'self'; worker-src 'self' blob:");
                    return new WebResourceResponse(type,type.startsWith("image/")?null:"UTF-8",200,"OK",headers,asset(path));
                }catch(IOException ex){
                    return new WebResourceResponse("text/plain","UTF-8",404,"Missing",null,new ByteArrayInputStream(new byte[0]));
                }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView web,WebResourceRequest req){
                Uri uri=req.getUrl();
                if(local(uri))return false;
                if(req.isForMainFrame()&&req.hasGesture()&&"https".equals(uri.getScheme())){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(android.content.ActivityNotFoundException ignored){}
                }
                return true;
            }
        });
        view.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest r){
                if(!local(r.getOrigin())||!Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)||pending!=null){r.deny();return;}
                if(checkSelfPermission(CAMERA)==PackageManager.PERMISSION_GRANTED)grantCamera(r);
                else{pending=r;requestPermissions(new String[]{CAMERA},41);}
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest r){if(pending==r)pending=null;}
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> result,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=result;
                String mime="*/*";
                for (String type:params.getAcceptTypes()) if(type.startsWith("image/")) mime="image/*";
                try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime),42);}
                catch(android.content.ActivityNotFoundException e){picker=null;result.onReceiveValue(null);}
                return true;
            }
        });
        view.loadUrl(BASE+"/index.html");
    }
    private void grantCamera(PermissionRequest r){r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});}
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] grants){
        super.onRequestPermissionsResult(code,names,grants);
        if(code==41&&pending!=null){
            PermissionRequest r=pending;pending=null;
            if(grants.length>0&&grants[0]==PackageManager.PERMISSION_GRANTED)grantCamera(r);else r.deny();
        }
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==42&&picker!=null){
            Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
            picker.onReceiveValue(uri!=null&&"content".equals(uri.getScheme())?new Uri[]{uri}:null);picker=null;
        }
    }
    @Override public void onBackPressed(){
        view.evaluateJavascript("(function(){const b=document.querySelector('dialog[open] .dismiss,.scanner .scanhead button,.app:not(.cozy-library) header button');if(b)b.click();return !!b})()",v->{if(!"true".equals(v)){if(updates!=null&&updates.staged())finish();else moveTaskToBack(true);}});
    }
    @Override protected void onPause(){view.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();view.onResume();}
    @Override protected void onDestroy(){view.destroy();if(updates!=null)updates.close();super.onDestroy();}
}
