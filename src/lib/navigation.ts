const allowedPath=/^\/(?:race\/[^/]+\/?|app(?:\/.*)?|organizer(?:\/.*)?|profile\/?|reset-password\/?)$/
export function safeNext(value:string|null|undefined,fallback='/app/registrations'){
 if(!value||!value.startsWith('/')||value.startsWith('//'))return fallback
 try{
  const decoded=decodeURIComponent(value)
  if(/[\x00-\x20]/.test(decoded)||decoded.includes(String.fromCharCode(92))||decoded.startsWith('//'))return fallback
  const url=new URL(value,'https://safe.invalid')
  if(url.origin!=='https://safe.invalid'||!allowedPath.test(decodeURIComponent(url.pathname)))return fallback
  return url.pathname+url.search+url.hash
 }catch{return fallback}
}
export function loginLocation(path:string){return '/login?next='+encodeURIComponent(safeNext(path))}
export function completeProfile(profile:Record<string,unknown>|null){
 const minimum:Record<string,number>={first_name:2,last_name:2,document_number:5,emergency_contact_name:2,emergency_contact_phone:6}
 return !!profile&&Object.entries(minimum).every(([key,min])=>typeof profile[key]==='string'&&(profile[key] as string).trim().length>=min)
}
export function requestOrigin(request:Request){
 const url=new URL(request.url),host=request.headers.get('host')||''
 if(['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host))return url.protocol+'//'+host
 return url.origin
}
export function databaseMessage(error:{code?:string;message:string}){
 return ['PGRST202','42P01','42703','42883'].includes(error.code||'')?
 'Falta actualizar la configuración de Safe Race en Supabase. Revisa la guía de instalación.':error.message
}
