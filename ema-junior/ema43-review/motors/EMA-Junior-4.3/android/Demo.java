package dev.imajunior.economy.sandbox;
import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.view.MotionEvent;
import android.webkit.*;
import android.widget.*;
import android.graphics.Color;
import java.util.Locale;
/** Test client only. No JS bridge, signing secrets or payment permissions. */
public final class Demo extends Activity {
  private WebView web;
  private String origin;
  private LinearLayout page;
  private void menu() {
    if(web!=null){web.stopLoading();web.destroy();web=null;}
    page=new LinearLayout(this);page.setOrientation(1);page.setBackgroundColor(Color.rgb(244,246,252));page.setPadding(36,72,36,56);
    final TextView title=new TextView(this);title.setText("ایما جونیور  |  اقتصاد آزمایشی");title.setTextSize(23);title.setTextColor(Color.rgb(46,32,110));page.addView(title);
    TextView desc=new TextView(this);desc.setText("فقط برای تست. از نشانی HTTPS سرور آزمایشی خودتان استفاده کنید. از وارد کردن اطلاعات شخصی یا مالی خودداری کنید. این برنامه هیچ پرداخت واقعی انجام نمی‌دهد.");desc.setTextSize(16);desc.setPadding(0,24,0,22);page.addView(desc);
    final EditText url=new EditText(this);url.setSingleLine(true);url.setTextSize(14);url.setInputType(17);url.setHint("https://your-sandbox.example");url.setText(getPreferences(0).getString("host",""));page.addView(url);
    for(final String route:new String[]{"/wallet","/"}){
      Button b=new Button(this);b.setText(route.length()>1?"کیف پول آزمایشی":"ورود به شهر سه‌بعدی");b.setOnClickListener(new View.OnClickListener(){public void onClick(View v){
        String x=url.getText().toString().trim().toLowerCase(Locale.US).replaceFirst("/$","");
        if(!x.matches("https://[a-z0-9][a-z0-9.-]*[a-z0-9](:[0-9]{1,5})?")){url.setError("فقط مبدأ HTTPS بدون مسیر");return;}
        getPreferences(0).edit().putString("host",x).apply();origin=x;start(route);
      }});page.addView(b);
    }
    ScrollView scroll=new ScrollView(this);scroll.addView(page);setContentView(scroll);
  }
  private boolean own(String url){return url!=null && url.startsWith(origin+"/");}
  private void start(String path){
    web=new WebView(this){
      private void capture(boolean active){
        if(getParent()!=null)getParent().requestDisallowInterceptTouchEvent(active);
      }
      @Override public boolean onTouchEvent(MotionEvent event){
        int a=event.getActionMasked();
        if(a==MotionEvent.ACTION_DOWN || a==MotionEvent.ACTION_POINTER_DOWN){
          capture(true);
          if(!hasFocus())requestFocus();
        }
        boolean handled=super.onTouchEvent(event);
        if(a==MotionEvent.ACTION_UP || a==MotionEvent.ACTION_CANCEL || !handled)capture(false);
        return handled;
      }
      @Override protected void onDetachedFromWindow(){capture(false);super.onDetachedFromWindow();}
    };
    web.setFocusable(true);web.setFocusableInTouchMode(true);web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings s=web.getSettings();s.setSupportZoom(false);s.setBuiltInZoomControls(false);s.setDisplayZoomControls(false);
    s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setSupportMultipleWindows(false);s.setJavaScriptCanOpenWindowsAutomatically(false);
    web.setWebViewClient(new WebViewClient(){
      public boolean shouldOverrideUrlLoading(WebView view,String url){return !own(url);}
      public void onReceivedError(WebView v,int c,String d,String u){Toast.makeText(Demo.this,"سرور در دسترس نیست. با دکمهٔ برگشت آدرس را بررسی کنید.",Toast.LENGTH_LONG).show();}
    });
    setContentView(web);web.loadUrl(origin+path);
  }
  public void onCreate(Bundle state){super.onCreate(state);menu();}
  public void onBackPressed(){if(web==null){super.onBackPressed();return;}if(web.canGoBack())web.goBack();else menu();}
  protected void onPause(){if(web!=null)web.onPause();super.onPause();}
  protected void onResume(){super.onResume();if(web!=null)web.onResume();}
  protected void onDestroy(){if(web!=null)web.destroy();super.onDestroy();}
}
