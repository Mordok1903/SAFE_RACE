#pragma once
#include <Preferences.h>
#include <WebServer.h>
#include <vector>
#include <ctype.h>

// USB configuration is available only to a physically connected computer.
// The phone portal is an explicitly enabled, password protected access point.
class SafeRaceSetup {
 struct Network {String ssid,password;};
 Preferences prefs;
 WebServer server{80};
 std::vector<Network> saved;
 String token,endpoint,version,apName,apPassword,nonce,line;
 bool storageReady=false,portal=false,changed=false,connecting=false,overflow=false,buttonHandled=false;
 uint32_t portalUntil=0,closeAt=0,buttonAt=0,attemptAt=0,nextAttempt=0,rebootAt=0;
 size_t nextNetwork=0;
 static String escape(String text){text.replace("&","&amp;");text.replace("<","&lt;");text.replace(">","&gt;");text.replace("\"","&quot;");text.replace("'","&#39;");return text;}
 static String randomCode(size_t count){const char alphabet[]="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";String out;for(size_t i=0;i<count;i++)out+=alphabet[esp_random()%32];return out;}
 static bool validText(const String &value,size_t min,size_t max){if(value.length()<min||value.length()>max)return false;for(size_t i=0;i<value.length();i++)if(uint8_t(value[i])<32||uint8_t(value[i])==127)return false;return true;}
 static bool validToken(const String &value){if(value.length()!=67||!value.startsWith("sr_"))return false;for(size_t i=3;i<value.length();i++)if(!isxdigit(static_cast<unsigned char>(value[i])))return false;return true;}
 static bool validEndpoint(const String &value){
  if(!value.startsWith("https://"))return false;const int slash=value.indexOf('/',8);if(slash<0||value.substring(slash)!="/functions/v1/device-positions")return false;
  String host=value.substring(8,slash);host.toLowerCase();if(!host.endsWith(".supabase.co")||host.startsWith(".")||host.indexOf("..")>=0)return false;
  for(size_t i=0;i<host.length();i++)if(!isalnum(static_cast<unsigned char>(host[i]))&&host[i]!='-'&&host[i]!='.')return false;return true;
 }
 bool parseNetworks(cJSON *array,std::vector<Network> &out,String &error,bool allowKeep){
  if(!cJSON_IsArray(array)||cJSON_GetArraySize(array)<1||cJSON_GetArraySize(array)>5){error="Guarda entre una y cinco redes personales de 2.4 GHz.";return false;}
  out.clear();cJSON *item=nullptr;cJSON_ArrayForEach(item,array){
   cJSON *s=cJSON_GetObjectItemCaseSensitive(item,"ssid"),*p=cJSON_GetObjectItemCaseSensitive(item,"password");
   if(!cJSON_IsString(s)||!validText(s->valuestring,1,31)){error="El nombre de red debe tener entre 1 y 31 bytes, sin saltos de linea.";return false;}
   Network n;n.ssid=s->valuestring;
   if(cJSON_IsString(p))n.password=p->valuestring;
   if(allowKeep&&n.password.isEmpty()&&cJSON_IsTrue(cJSON_GetObjectItemCaseSensitive(item,"keepPassword")))for(const auto &old:saved)if(old.ssid==n.ssid)n.password=old.password;
   if(!validText(n.password,8,63)){error="Cada red requiere una clave personal de 8 a 63 bytes. No se admiten portales ni cuentas institucionales.";return false;}
   for(const auto &previous:out)if(previous.ssid==n.ssid){error="No repitas el mismo nombre de red.";return false;}
   out.push_back(n);
  }return true;
 }
 bool persistNetworks(const std::vector<Network> &next,String &error){
  cJSON *array=cJSON_CreateArray();for(const auto &n:next){cJSON *item=cJSON_CreateObject();cJSON_AddStringToObject(item,"ssid",n.ssid.c_str());cJSON_AddStringToObject(item,"password",n.password.c_str());cJSON_AddItemToArray(array,item);}
  char *raw=cJSON_PrintUnformatted(array);const bool ok=storageReady&&raw&&prefs.putString("networks",raw)==strlen(raw);cJSON_free(raw);cJSON_Delete(array);
  if(!ok){error="No se pudo guardar la red en la memoria del accesorio.";return false;}
  saved=next;changed=true;connecting=false;nextNetwork=0;nextAttempt=0;
  if(portal)closeAt=millis()+2500;else WiFi.disconnect(false,false);return true;
 }
 void fillStatus(cJSON *response,bool includeSetupKey=false){
  cJSON_AddStringToObject(response,"firmware",version.c_str());cJSON_AddNumberToObject(response,"protocol",1);
  cJSON_AddBoolToObject(response,"wifiConnected",WiFi.status()==WL_CONNECTED);cJSON_AddStringToObject(response,"ip",WiFi.status()==WL_CONNECTED?WiFi.localIP().toString().c_str():"");
  cJSON_AddBoolToObject(response,"deviceConfigured",ready());cJSON_AddBoolToObject(response,"setupActive",portal);cJSON_AddStringToObject(response,"setupSsid",apName.c_str());
  if(includeSetupKey)cJSON_AddStringToObject(response,"setupPassword",apPassword.c_str());
  cJSON *array=cJSON_CreateArray();for(const auto &n:saved){cJSON *item=cJSON_CreateObject();cJSON_AddStringToObject(item,"ssid",n.ssid.c_str());cJSON_AddBoolToObject(item,"hasPassword",true);cJSON_AddItemToArray(array,item);}cJSON_AddItemToObject(response,"networks",array);
 }
 void reply(cJSON *response){char *raw=cJSON_PrintUnformatted(response);if(raw){String frame="SR_CFG ";frame+=raw;frame+='\n';Serial.print(frame);cJSON_free(raw);}cJSON_Delete(response);}
 void command(const String &json){
  cJSON *request=cJSON_Parse(json.c_str());if(!request)return;
  cJSON *id=cJSON_GetObjectItemCaseSensitive(request,"id"),*cmd=cJSON_GetObjectItemCaseSensitive(request,"command");
  if(!cJSON_IsString(id)||strlen(id->valuestring)>64||!cJSON_IsString(cmd)){cJSON_Delete(request);return;}
  cJSON *response=cJSON_CreateObject();cJSON_AddNumberToObject(response,"v",1);cJSON_AddStringToObject(response,"id",id->valuestring);
  String error,action=cmd->valuestring;bool ok=true,key=false;
  if(action=="status"){}
  else if(action=="wifi_save"){std::vector<Network> next;ok=parseNetworks(cJSON_GetObjectItemCaseSensitive(request,"networks"),next,error,true)&&persistNetworks(next,error);}
  else if(action=="device_save"){
   cJSON *t=cJSON_GetObjectItemCaseSensitive(request,"token"),*url=cJSON_GetObjectItemCaseSensitive(request,"endpoint");
   if(!cJSON_IsString(t)||!cJSON_IsString(url)||!validToken(t->valuestring)||!validEndpoint(url->valuestring)){ok=false;error="Credencial o receptor HTTPS de Supabase invalidos.";}
   else{cJSON *device=cJSON_CreateObject();cJSON_AddStringToObject(device,"token",t->valuestring);cJSON_AddStringToObject(device,"endpoint",url->valuestring);char *raw=cJSON_PrintUnformatted(device);ok=storageReady&&raw&&prefs.putString("device",raw)==strlen(raw);cJSON_free(raw);cJSON_Delete(device);if(ok){token=t->valuestring;endpoint=url->valuestring;changed=true;}else error="No se pudo guardar la vinculacion en memoria.";}
  }else if(action=="setup_start"){ok=startPortal();key=ok;if(!ok)error="No se pudo activar la configuracion local.";}
  else if(action=="setup_stop"){if(portal)closeAt=millis()+500;}
  else if(action=="restart")rebootAt=millis()+600;
  else{ok=false;error="Comando de configuracion desconocido.";}
  cJSON_AddBoolToObject(response,"ok",ok);if(!ok)cJSON_AddStringToObject(response,"error",error.c_str());fillStatus(response,key);reply(response);cJSON_Delete(request);
 }
 void headers(){server.sendHeader("Cache-Control","no-store");server.sendHeader("X-Content-Type-Options","nosniff");server.sendHeader("X-Frame-Options","DENY");server.sendHeader("Content-Security-Policy","default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");}
 void portalPage(const String &message="",bool success=false){
  String html=F("<!doctype html><html lang='es'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Safe Race Configurar red</title><style>body{margin:0;background:#eef3fa;color:#14263f;font:16px Arial;line-height:1.5;padding:24px}main{max-width:520px;margin:auto;background:white;border-radius:18px;padding:24px}small{color:#64748b}h1{font-size:25px}label{display:block;margin:18px 0}input{display:block;box-sizing:border-box;width:100%;padding:13px;border:1px solid #bbc9da;border-radius:9px;margin-top:6px;font:inherit}button{background:#225bd6;color:white;padding:14px;border:0;border-radius:9px;width:100%;font:inherit}.note{background:#eef5ff;padding:13px;border-radius:9px}.message{padding:13px;background:#fff4df;border-radius:9px}</style><main><small>SAFE RACE / ACCESORIO GPS</small><h1>Configurar una red Wi-Fi</h1><p>Este panel pertenece al accesorio. No necesita Internet para guardar la red.</p>");
  if(message.length())html+="<p class='message'>"+escape(message)+"</p>";
  if(!success){html+="<p class='note'>Modo temporal de 10 minutos. Usa una red personal de 2,4 GHz con clave. Durante esta configuracion se pausa la transmision de posiciones.</p><form method='post' action='/save'><input type='hidden' name='nonce' value='"+nonce+"'><label>Nombre exacto de la red<input name='ssid' maxlength='31' required autocomplete='off' autocapitalize='none'></label><label>Contrasena de la red<input name='password' type='password' minlength='8' maxlength='63' required autocomplete='off'></label><button>Guardar red y volver a conectar</button></form><p><small>Si ya estaba guardada, se actualizara su clave. Las demas redes se conservan. Hasta cinco redes.</small></p>";}
  html+=F("<p><small>Vuelve a conectar tu celular a Internet para consultar Safe Race. No se admiten redes que pidan iniciar sesion en una pagina ni credenciales de universidad.</small></p></main></html>");headers();server.send(200,"text/html; charset=utf-8",html);
 }
 void saveFromPhone(){
  if(!portal||!server.hasArg("nonce")||server.arg("nonce")!=nonce||server.hostHeader()!="192.168.4.1"){headers();server.send(403,"text/plain; charset=utf-8","Sesion de configuracion invalida. Vuelve a abrir http://192.168.4.1");return;}
  Network n{server.arg("ssid"),server.arg("password")};if(!validText(n.ssid,1,31)||!validText(n.password,8,63)){portalPage("Revisa nombre y clave: 1 a 31 bytes para el nombre y 8 a 63 para la clave.");return;}
  std::vector<Network> next=saved;bool replaced=false;for(auto &old:next)if(old.ssid==n.ssid){old=n;replaced=true;}if(!replaced){if(next.size()>=5){portalPage("Ya hay cinco redes. Actualiza una existente o administra la lista por USB.");return;}next.insert(next.begin(),n);}
  String error;if(!persistNetworks(next,error)){portalPage(error);return;}portalPage("Red guardada en el accesorio. Este panel se cerrara y se intentara conectar. Comprueba la ultima comunicacion en Safe Race.",true);
 }
 void stopPortal(){server.stop();WiFi.softAPdisconnect(true);WiFi.mode(WIFI_STA);portal=false;closeAt=0;connecting=false;nextAttempt=0;Serial.println("Configuracion local cerrada; retomando conexion Wi-Fi.");}
public:
 void begin(const char *firmware){
  version=firmware;pinMode(0,INPUT_PULLUP);storageReady=prefs.begin("saferace",false);
  String raw=storageReady?prefs.getString("networks",""):"";cJSON *array=cJSON_Parse(raw.c_str());String error;
  if(!parseNetworks(array,saved,error,false)){saved.clear();for(const auto &n:WIFI_NETWORKS)if(validText(n.ssid,1,31)&&validText(n.password,8,63)&&String(n.ssid).indexOf("NOMBRE_WIFI")<0&&saved.size()<5)saved.push_back({n.ssid,n.password});}cJSON_Delete(array);
  token=DEVICE_TOKEN;endpoint=INGEST_URL;raw=storageReady?prefs.getString("device",""):"";cJSON *device=cJSON_Parse(raw.c_str());if(device){cJSON *t=cJSON_GetObjectItemCaseSensitive(device,"token"),*u=cJSON_GetObjectItemCaseSensitive(device,"endpoint");if(cJSON_IsString(t)&&cJSON_IsString(u)&&validToken(t->valuestring)&&validEndpoint(u->valuestring)){token=t->valuestring;endpoint=u->valuestring;}cJSON_Delete(device);}
  char suffix[7];snprintf(suffix,sizeof(suffix),"%06X",unsigned(ESP.getEfuseMac()&0xffffff));apName=String("SafeRace-")+suffix;
  apPassword=storageReady?prefs.getString("setupkey",""):"";if(apPassword.length()!=14){apPassword=randomCode(14);if(storageReady&&prefs.putString("setupkey",apPassword)!=apPassword.length())storageReady=false;}
  WiFi.mode(WIFI_STA);WiFi.setAutoReconnect(false);
  server.on("/",HTTP_GET,[this](){if(server.hostHeader()!="192.168.4.1"){headers();server.send(403,"text/plain","Abre http://192.168.4.1");return;}portalPage();});server.on("/save",HTTP_POST,[this](){saveFromPhone();});server.onNotFound([this](){headers();server.send(404,"text/plain","Pagina no encontrada");});
  Serial.printf("Configuracion guardada: %u redes. USB disponible; BOOT 3 segundos activa el panel local.\n",unsigned(saved.size()));
  if(!storageReady)Serial.println("No se pudo abrir la memoria de configuracion; revisa el accesorio antes de guardar cambios.");
 }
 bool ready()const{return validToken(token)&&validEndpoint(endpoint);}
 const char *deviceToken()const{return token.c_str();}
 const char *ingestUrl()const{return endpoint.c_str();}
 bool active()const{return portal;}
 bool takeChanged(){const bool result=changed;changed=false;return result;}
 bool startPortal(){
  if(!storageReady)return false;
  WiFi.disconnect(false,false);WiFi.mode(WIFI_AP_STA);WiFi.softAPConfig(IPAddress(192,168,4,1),IPAddress(192,168,4,1),IPAddress(255,255,255,0));
  if(!WiFi.softAP(apName.c_str(),apPassword.c_str(),1,false,1)){WiFi.mode(WIFI_STA);return false;}
  nonce=randomCode(32);portal=true;portalUntil=millis()+600000;closeAt=0;connecting=false;server.begin();
  Serial.printf("Panel local activo 10 minutos. Red: %s | Clave de configuracion: %s | http://192.168.4.1\n",apName.c_str(),apPassword.c_str());return true;
 }
 void poll(){
  while(Serial.available()){const char c=Serial.read();if(c=='\n'){if(!overflow&&line.startsWith("SR_CFG "))command(line.substring(7));line="";overflow=false;}else if(c!='\r'){if(line.length()<4096&&!overflow)line+=c;else{line="";overflow=true;}}}
  const uint32_t now=millis();if(rebootAt&&int32_t(now-rebootAt)>=0)ESP.restart();
  if(digitalRead(0)==LOW){if(!buttonAt)buttonAt=now;if(!buttonHandled&&uint32_t(now-buttonAt)>=3000){buttonHandled=true;if(!portal)startPortal();}}else{buttonAt=0;buttonHandled=false;}
  if(portal){server.handleClient();if(int32_t(now-portalUntil)>=0||(closeAt&&int32_t(now-closeAt)>=0))stopPortal();return;}
  if(WiFi.status()==WL_CONNECTED){connecting=false;return;}
  if(saved.empty())return;
  if(connecting){if(uint32_t(now-attemptAt)<15000)return;connecting=false;WiFi.disconnect(false,false);nextAttempt=now+3000;}
  if(nextAttempt&&int32_t(now-nextAttempt)<0)return;
  const size_t index=nextNetwork++%saved.size();Serial.printf("Wi-Fi: intentando red guardada #%u.\n",unsigned(index+1));WiFi.begin(saved[index].ssid.c_str(),saved[index].password.c_str());connecting=true;attemptAt=now;
 }
};
