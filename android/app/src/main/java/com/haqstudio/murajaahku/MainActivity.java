package com.haqstudio.murajaahku;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(PhoneSettingsPlugin.class);
        Edition.register(this);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
