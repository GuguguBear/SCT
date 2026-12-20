package com.sct.starcitizentools;

import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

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
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(36, 48, 36, 36);
        layout.setBackgroundColor(Color.parseColor("#04070A"));

        TextView title = new TextView(this);
        title.setText("SCT 舰桥平板");
        title.setTextColor(Color.parseColor("#3FD4EF"));
        title.setTextSize(22);
        layout.addView(title);

        TextView hint = new TextView(this);
        hint.setText("推荐平板。手机或平板与电脑连接同一局域网后，填写电脑上显示的地址。");
        hint.setTextColor(Color.parseColor("#7D97A4"));
        hint.setTextSize(14);
        hint.setPadding(0, 16, 0, 16);
        layout.addView(hint);

        EditText input = new EditText(this);
        input.setHint("http://PC-LAN-ADDRESS:29420");
        input.setText(prefs.getString("base", "http://"));
        input.setTextColor(Color.parseColor("#D6EEF5"));
        input.setHintTextColor(Color.parseColor("#7D97A4"));
        input.setBackgroundColor(Color.parseColor("#0A1218"));
        input.setPadding(24, 24, 24, 24);
        layout.addView(input);

        Button button = new Button(this);
        button.setText("打开舰桥");
        button.setOnClickListener(v -> {
            String base = input.getText().toString().trim();
            if (!base.startsWith("http://") && !base.startsWith("https://")) {
                base = "http://" + base;
            }
            prefs.edit().putString("base", base).apply();
            showBridge(base);
        });
        layout.addView(button);
        setContentView(layout);
    }

    private void showBridge(String base) {
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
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
