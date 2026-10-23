#pragma once
// Copia este archivo como config.h. No compartas ese archivo con tus credenciales.
struct WifiNetwork { const char *ssid; const char *password; };
static const WifiNetwork WIFI_NETWORKS[] = {
 {"NOMBRE_WIFI_O_HOTSPOT_2_4_GHZ", "CONTRASENA"},
 // {"OTRA_RED", "OTRA_CONTRASENA"},
};
static const char *INGEST_URL="https://tsevslfejuitwtbchwxi.supabase.co/functions/v1/device-positions";
static const char *DEVICE_TOKEN="PEGA_AQUI_LA_CREDENCIAL_sr_...";
static const int GPS_RX_PIN=16;
static const int GPS_TX_PIN=17;
static const uint32_t GPS_BAUD=9600;

