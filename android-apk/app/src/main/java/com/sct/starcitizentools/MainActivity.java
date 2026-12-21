package com.sct.starcitizentools;

import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.Locale;

public class MainActivity extends Activity {
    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        SharedPreferences prefs = getSharedPreferences("sct", MODE_PRIVATE);
        String saved = prefs.getString("base", "");
        if (saved.isEmpty()) {
            showConnect(prefs);
        } else {
            showBridge(saved);
        }
    }

    private void showConnect(SharedPreferences prefs) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(Color.parseColor("#04070A"));

        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        int side = Math.max(48, (getResources().getDisplayMetrics().widthPixels - 920) / 2);
        layout.setPadding(side, 96, side, 48);
        layout.setGravity(Gravity.CENTER_VERTICAL);

        TextView brand = new TextView(this);
        brand.setText("SCT");
        brand.setTextColor(Color.parseColor("#3FD4EF"));
        brand.setTextSize(28);
        brand.setLetterSpacing(0.18f);
        brand.setTypeface(Typeface.SANS_SERIF, Typeface.BOLD);
        layout.addView(brand);

        TextView title = new TextView(this);
        title.setText(copy("title"));
        title.setTextColor(Color.parseColor("#D6EEF5"));
        title.setTextSize(22);
        title.setPadding(0, 18, 0, 0);
        layout.addView(title);

        TextView hint = new TextView(this);
        hint.setText(copy("hint"));
        hint.setTextColor(Color.parseColor("#7D97A4"));
        hint.setTextSize(16);
        hint.setPadding(0, 16, 0, 24);
        layout.addView(hint);

        EditText input = new EditText(this);
        input.setHint("http://PC-LAN-ADDRESS:29420");
        input.setText(prefs.getString("base", "http://"));
        input.setTextColor(Color.parseColor("#D6EEF5"));
        input.setHintTextColor(Color.parseColor("#7D97A4"));
        input.setTextSize(16);
        input.setPadding(28, 28, 28, 28);
        input.setBackground(box("#0A1218", "#1B3644"));
        layout.addView(input, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        Button button = new Button(this);
        button.setText(copy("open"));
        button.setTextColor(Color.parseColor("#3FD4EF"));
        button.setTextSize(16);
        button.setAllCaps(false);
        button.setBackground(box("#0D3A48", "#2A8AA0"));
        LinearLayout.LayoutParams buttonParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        );
        buttonParams.topMargin = 24;
        button.setOnClickListener(v -> {
            String base = input.getText().toString().trim();
            if (!base.startsWith("http://") && !base.startsWith("https://")) {
                base = "http://" + base;
            }
            prefs.edit().putString("base", base).apply();
            showBridge(base);
        });
        layout.addView(button, buttonParams);
        scroll.addView(layout);
        setContentView(scroll);
    }

    private GradientDrawable box(String fill, String stroke) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(Color.parseColor(fill));
        drawable.setStroke(2, Color.parseColor(stroke));
        drawable.setCornerRadius(0);
        return drawable;
    }

    private String copy(String key) {
        String lang = Locale.getDefault().toLanguageTag().toLowerCase(Locale.US);
        if (lang.startsWith("zh-tw") || lang.startsWith("zh-hk") || lang.startsWith("zh-mo") || lang.contains("hant")) {
            if (key.equals("title")) return "SCT 艦橋平板";
            if (key.equals("hint")) return "建議用平板橫向使用。手機或平板與電腦連上同一個區域網路後，填入電腦上顯示的位址。";
            return "開啟艦橋";
        }
        if (lang.startsWith("zh")) {
            if (key.equals("title")) return "SCT 舰桥平板";
            if (key.equals("hint")) return "推荐平板横屏使用。手机或平板与电脑连接同一局域网后，填写电脑上显示的地址。";
            return "打开舰桥";
        }
        if (lang.startsWith("de")) {
            if (key.equals("title")) return "SCT-Tabletbrücke";
            if (key.equals("hint")) return "Tablet im Querformat empfohlen. Handy oder Tablet ins gleiche WLAN wie den PC bringen und die dort angezeigte Adresse eintragen.";
            return "Brücke öffnen";
        }
        if (lang.startsWith("ko")) {
            if (key.equals("title")) return "SCT 함교 태블릿";
            if (key.equals("hint")) return "태블릿은 가로 화면을 권장합니다. 휴대폰이나 태블릿을 PC와 같은 네트워크에 연결한 뒤, PC에 표시된 주소를 입력하세요.";
            return "함교 열기";
        }
        if (lang.startsWith("ja")) {
            if (key.equals("title")) return "SCT 艦橋タブレット";
            if (key.equals("hint")) return "タブレットは横向きがおすすめです。スマホやタブレットをPCと同じネットワークにつなぎ、PCに表示されたアドレスを入力してください。";
            return "艦橋を開く";
        }
        if (lang.startsWith("ru")) {
            if (key.equals("title")) return "Планшетный мостик SCT";
            if (key.equals("hint")) return "Планшет лучше держать горизонтально. Подключите телефон или планшет к той же сети, что и компьютер, и введите адрес, который показан на компьютере.";
            return "Открыть мостик";
        }
        if (key.equals("title")) return "SCT tablet deck";
        if (key.equals("hint")) return "Landscape tablet works best. Connect the phone or tablet to the same network as the PC, then enter the address shown on the PC.";
        return "Open deck";
    }

    private void showBridge(String base) {
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        webView.clearCache(true);
        webView.setWebViewClient(new WebViewClient());
        webView.setBackgroundColor(Color.parseColor("#04070A"));
        webView.loadUrl(base);
        setContentView(webView, new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        getSharedPreferences("sct", MODE_PRIVATE).edit().remove("base").apply();
        recreate();
    }
}
