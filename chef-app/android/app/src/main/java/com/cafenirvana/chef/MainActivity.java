package com.cafenirvana.chef;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(KitchenBridgePlugin.class);
        super.onCreate(savedInstanceState);
        KitchenMonitorService.ensureStarted(this);
    }
}
