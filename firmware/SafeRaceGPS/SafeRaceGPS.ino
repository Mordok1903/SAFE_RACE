#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <TinyGPS++.h>
#include <cJSON.h>
#include <esp_system.h>
#include <time.h>
#if __has_include("config.h")
#include "config.h"
#else
#include "config.example.h"
#endif
#include "Provisioning.h"
extern const uint8_t ca_bundle_start[] asm("_binary_x509_crt_bundle_start");
extern const uint8_t ca_bundle_end[] asm("_binary_x509_crt_bundle_end");
static const char *VERSION="saferace-s3-2.0.0";
struct Sample {char id[37];char captured[28];bool fix;double lat,lng,hdop,speed,heading,accuracy;int satellites,quality;uint32_t queuedAt;};
// UBX-NAV-POSLLH reports hAcc in millimetres. The parser checks the checksum
// and pairs it with a fresh NMEA position before using it as metric accuracy.
struct UbxAccuracy {
 uint8_t state=0,cls=0,msg=0,a=0,b=0,receivedA=0,data[28];uint16_t len=0,index=0;
 double metres=0,lat=0,lng=0;uint32_t at=0;
 void sum(uint8_t c){a+=c;b+=a;}
 uint32_t u32(int offset){return uint32_t(data[offset])|(uint32_t(data[offset+1])<<8)|(uint32_t(data[offset+2])<<16)|(uint32_t(data[offset+3])<<24);}
 void feed(uint8_t c){
  switch(state){
   case 0:if(c==0xb5)state=1;break;
   case 1:state=c==0x62?2:0;a=b=0;break;
   case 2:cls=c;sum(c);state=3;break;
   case 3:msg=c;sum(c);state=4;break;
   case 4:len=c;sum(c);state=5;break;
   case 5:len|=uint16_t(c)<<8;sum(c);index=0;state=len>512?0:len?6:7;break;
   case 6:if(index<28)data[index]=c;sum(c);if(++index==len)state=7;break;
   case 7:receivedA=c;state=8;break;
   case 8:if(receivedA==a&&c==b&&cls==1&&msg==2&&len==28){lng=int32_t(u32(4))*1e-7;lat=int32_t(u32(8))*1e-7;metres=u32(20)/1000.0;at=millis();}state=0;break;
  }
 }
};
extern HardwareSerial gpsSerial;
void requestAccuracy(){uint8_t message[]={0xb5,0x62,0x06,0x01,0x03,0x00,0x01,0x02,0x01,0,0};uint8_t a=0,b=0;for(int i=2;i<9;i++){a+=message[i];b+=a;}message[9]=a;message[10]=b;gpsSerial.write(message,sizeof(message));}
QueueHandle_t samples;
SafeRaceSetup setupDevice;
HardwareSerial gpsSerial(1);
bool halted=false;
// Event handlers run on the network task. They only report state; reconnects
// and scans remain in setup/loop so they cannot race WiFiMulti's own scan.
void reportWifiEvent(arduino_event_id_t event,arduino_event_info_t info){
 if(event==ARDUINO_EVENT_WIFI_STA_CONNECTED)Serial.println("Wi-Fi: asociado al router; esperando direccion IP.");
 else if(event==ARDUINO_EVENT_WIFI_STA_GOT_IP){Serial.print("Wi-Fi conectado. IP: ");Serial.println(IPAddress(info.got_ip.ip_info.ip.addr));}
 else if(event==ARDUINO_EVENT_WIFI_STA_DISCONNECTED){
  const auto reason=static_cast<wifi_err_reason_t>(info.wifi_sta_disconnected.reason);
  Serial.printf("Wi-Fi: desconectado. Motivo=%u (%s).\n",unsigned(reason),WiFi.STA.disconnectReasonName(reason));
 }else if(event==ARDUINO_EVENT_WIFI_STA_LOST_IP)Serial.println("Wi-Fi: se perdio la direccion IP del router.");
}
void reportConfiguredWifi(){
 Serial.println("Wi-Fi: buscando redes de 2.4 GHz configuradas; no se muestran nombres ni claves.");
 const int found=WiFi.scanNetworks(false,true);
 if(found<0){Serial.println("Wi-Fi: no se pudo completar el escaneo; se reintentara conectar.");return;}
 size_t configured=0;
 for(const auto &network:WIFI_NETWORKS){
  ++configured;int best=-1;
  for(int i=0;i<found;++i)if(WiFi.SSID(i)==network.ssid&&(best<0||WiFi.RSSI(i)>WiFi.RSSI(best)))best=i;
  if(best>=0)Serial.printf("Wi-Fi: red configurada #%u detectada; senal=%ld dBm; canal=%ld.\n",unsigned(configured),long(WiFi.RSSI(best)),long(WiFi.channel(best)));
  else Serial.printf("Wi-Fi: red configurada #%u NO visible con ese nombre. Revisa SSID, cobertura y si la red esta oculta.\n",unsigned(configured));
 }
 WiFi.scanDelete();
}
void uuid(char *out){
 uint8_t b[16];esp_fill_random(b,sizeof(b));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
 snprintf(out,37,"%02x%02x%02x%02x-%02x%02x-%02x%02x-%02x%02x-%02x%02x%02x%02x%02x%02x",b[0],b[1],b[2],b[3],b[4],b[5],b[6],b[7],b[8],b[9],b[10],b[11],b[12],b[13],b[14],b[15]);
}
void gpsTask(void *){
 TinyGPSPlus gps;
 UbxAccuracy ubx;
 TinyGPSCustom quality(gps,"GPGGA",6);
 gpsSerial.setRxBufferSize(4096);gpsSerial.begin(GPS_BAUD,SERIAL_8N1,GPS_RX_PIN,GPS_TX_PIN);
 uint32_t last=0,requested=0;
 for(;;){
  while(gpsSerial.available()){uint8_t c=gpsSerial.read();gps.encode(c);ubx.feed(c);}
  if(uint32_t(millis()-requested)>30000||requested==0){requested=millis();requestAccuracy();}
  if(uint32_t(millis()-last)>=5000){
   last=millis();Sample s={};s.queuedAt=millis();uuid(s.id);
   s.fix=gps.location.isValid()&&gps.location.age()<3000&&gps.date.isValid()&&gps.time.isValid()&&gps.time.age()<3000&&gps.date.year()>=2024&&gps.date.year()<=2039;
   s.quality=quality.isValid()?atoi(quality.value()):0;s.fix=s.fix&&s.quality>0;
   if(s.fix){
    s.lat=gps.location.lat();s.lng=gps.location.lng();
    s.accuracy=ubx.at&&uint32_t(millis()-ubx.at)<1500&&ubx.metres>0&&ubx.metres<=100000&&TinyGPSPlus::distanceBetween(s.lat,s.lng,ubx.lat,ubx.lng)<5?ubx.metres:0;
    snprintf(s.captured,sizeof(s.captured),"%04d-%02d-%02dT%02d:%02d:%02d.%02dZ",gps.date.year(),gps.date.month(),gps.date.day(),gps.time.hour(),gps.time.minute(),gps.time.second(),gps.time.centisecond());
    s.hdop=gps.hdop.isValid()?gps.hdop.hdop():0;s.satellites=gps.satellites.isValid()?gps.satellites.value():0;
    s.speed=gps.speed.isValid()?gps.speed.mps():-1;s.heading=gps.course.isValid()?gps.course.deg():-1;
   }
   if(xQueueSend(samples,&s,0)!=pdTRUE){Sample discarded;xQueueReceive(samples,&discarded,0);xQueueSend(samples,&s,0);Serial.println("Cola llena: muestra mas antigua descartada.");}
   Serial.printf("GPS: %s | satelites=%lu | HDOP=%.2f | incertidumbre=%s | NMEA validos=%lu\n",s.fix?"posicion valida":"buscando posicion",gps.satellites.value(),gps.hdop.isValid()?gps.hdop.hdop():0,s.accuracy>0?(String(s.accuracy,1)+" m").c_str():"no informada",gps.passedChecksum());
  }
  vTaskDelay(pdMS_TO_TICKS(5));
 }
}
String payload(const Sample &s){
 cJSON *j=cJSON_CreateObject();cJSON_AddStringToObject(j,"sample_id",s.id);cJSON_AddBoolToObject(j,"fix_valid",s.fix);cJSON_AddStringToObject(j,"firmware_version",VERSION);
 if(s.fix){
  cJSON_AddStringToObject(j,"captured_at",s.captured);cJSON_AddNumberToObject(j,"latitude",s.lat);cJSON_AddNumberToObject(j,"longitude",s.lng);
  // La incertidumbre en metros solo procede de UBX; HDOP se informa aparte.
  if(s.accuracy>0)cJSON_AddNumberToObject(j,"accuracy_meters",s.accuracy);else cJSON_AddNullToObject(j,"accuracy_meters");if(s.hdop>0)cJSON_AddNumberToObject(j,"hdop",s.hdop);
  cJSON_AddNumberToObject(j,"satellites",s.satellites);cJSON_AddNumberToObject(j,"fix_quality",s.quality);
  if(s.speed>=0)cJSON_AddNumberToObject(j,"speed_mps",s.speed);if(s.heading>=0&&s.heading<360)cJSON_AddNumberToObject(j,"heading",s.heading);
 }
 char *raw=cJSON_PrintUnformatted(j);String result=raw?raw:"{}";cJSON_free(raw);cJSON_Delete(j);return result;
}
void setup(){
 Serial.begin(115200);delay(500);Serial.printf("Safe Race GPS: iniciando %s.\n",VERSION);
 samples=xQueueCreate(12,sizeof(Sample));if(!samples){Serial.println("Sin memoria para cola.");halted=true;return;}
 xTaskCreatePinnedToCore(gpsTask,"gps-reader",8192,nullptr,1,nullptr,1);
 WiFi.onEvent(reportWifiEvent);setupDevice.begin(VERSION);
 if(!setupDevice.ready())Serial.println("Vincula el accesorio desde Dispositivos en Safe Race por USB. La configuracion sigue disponible.");
 configTime(0,0,"pool.ntp.org","time.google.com");
}
void loop(){
 static Sample pending;static bool hasPending=false;static uint32_t retryAt=0,backoff=2000;
 setupDevice.poll();
 if(setupDevice.takeChanged()){hasPending=false;Sample old;while(xQueueReceive(samples,&old,0)==pdTRUE){};retryAt=0;backoff=2000;halted=false;}
 if(setupDevice.active()){delay(10);return;}
 if(!setupDevice.ready()){delay(20);return;}
 if(halted){delay(1000);return;}
 if(int32_t(millis()-retryAt)<0){delay(20);return;}
 const uint8_t wifiStatus=WiFi.status();
 if(wifiStatus!=WL_CONNECTED){Serial.printf("Sin Wi-Fi: estado=%u. Reintentando redes configuradas; revisa los mensajes anteriores.\n",unsigned(wifiStatus));retryAt=millis()+5000;return;}
 // El reloj correcto es necesario para verificar el certificado TLS.
 if(time(nullptr)<1704067200){Serial.println("Esperando sincronizacion de hora para HTTPS.");retryAt=millis()+2000;return;}
 if(hasPending&&uint32_t(millis()-pending.queuedAt)>60000){hasPending=false;Serial.println("Muestra antigua descartada; no se presenta como ubicacion actual.");}
 if(!hasPending)hasPending=xQueueReceive(samples,&pending,0)==pdTRUE;
 if(!hasPending){delay(20);return;}
 if(uint32_t(millis()-pending.queuedAt)>60000){hasPending=false;return;}
 WiFiClientSecure tls;tls.setCACertBundle(ca_bundle_start,size_t(ca_bundle_end-ca_bundle_start));tls.setHandshakeTimeout(10);
 HTTPClient http;http.setConnectTimeout(10000);http.setTimeout(10000);
 if(!http.begin(tls,setupDevice.ingestUrl())){Serial.println("No se pudo preparar HTTPS.");retryAt=millis()+5000;return;}
 http.addHeader("Content-Type","application/json");http.addHeader("Authorization",String("Bearer ")+setupDevice.deviceToken());
 const int code=http.POST(payload(pending));String response=http.getString();http.end();
 cJSON *ack=cJSON_Parse(response.c_str());const bool accepted=ack&&cJSON_IsTrue(cJSON_GetObjectItemCaseSensitive(ack,"accepted"));const bool stop=ack&&cJSON_IsTrue(cJSON_GetObjectItemCaseSensitive(ack,"halt"));
 if(code>=200&&code<300&&accepted){hasPending=false;backoff=2000;retryAt=millis()+1000;Serial.printf("Servidor confirmo recepcion HTTP %d.\n",code);}
 else if(code==401||code==403||(code==409&&stop)){Serial.printf("Transmision detenida HTTP %d: revisa credencial o estado de carrera. Reinicia tras corregir.\n",code);halted=true;}
 else if(code==400||code==422){Serial.printf("Muestra rechazada HTTP %d. Revisa fecha/calidad GPS.\n",code);hasPending=false;retryAt=millis()+5000;}
 else{Serial.printf("Sin confirmacion HTTP %d; reintento con el mismo identificador.\n",code);retryAt=millis()+backoff;backoff=min(backoff*2,uint32_t(30000));}
 cJSON_Delete(ack);delay(10);
}


