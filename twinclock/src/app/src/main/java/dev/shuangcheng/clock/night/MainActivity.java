package dev.shuangcheng.clock.night;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.res.Configuration;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;

@SuppressWarnings("deprecation")
public final class MainActivity extends Activity {
    private WebView web;

    @Override
    @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window window = getWindow();
        window.setStatusBarColor(0xff090d14);
        window.setNavigationBarColor(0xff090d14);

        web = new WebView(this);
        web.setBackgroundColor(0xff090d14);
        WebSettings settings = web.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        settings.setTextZoom(100);
        web.setWebChromeClient(new ThemeClient(window));
        setContentView(web);

        boolean dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
            == Configuration.UI_MODE_NIGHT_YES;
        web.loadUrl(dark ? "file:///android_asset/index.html#android-dark"
                         : "file:///android_asset/index.html#android-light");
    }

    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        boolean dark = (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        web.evaluateJavascript(dark ? "window.syncDeviceDark && window.syncDeviceDark(true)"
                                    : "window.syncDeviceDark && window.syncDeviceDark(false)", null);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}

// A title change from our bundled page only selects between two fixed palettes.
// No JavaScript interface, device permissions or network access are required.
@SuppressWarnings("deprecation")
final class ThemeClient extends WebChromeClient {
    private final Window window;

    ThemeClient(Window window) {
        super();
        this.window = window;
    }

    @Override
    public void onReceivedTitle(WebView view, String title) {
        boolean light = "TwinClock Light".equals(title);
        int color = light ? 0xfff6f7f9 : 0xff090d14;
        int flags = light ? (View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR) : 0;
        window.setStatusBarColor(color);
        window.setNavigationBarColor(color);
        window.getDecorView().setSystemUiVisibility(flags);
        view.setBackgroundColor(color);
    }
}
