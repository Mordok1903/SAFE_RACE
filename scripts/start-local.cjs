/* eslint-disable @typescript-eslint/no-require-imports -- Standalone CommonJS launcher for Windows. */
const fs=require('node:fs'),path=require('node:path'),net=require('node:net'),{spawn}=require('node:child_process')
const root=path.resolve(__dirname,'..'),dir=path.join(root,'.local')
fs.mkdirSync(dir,{recursive:true})
function alive(pid){try{process.kill(pid,0);return true}catch{return false}}
function start(name,args){const state=path.join(dir,name+'.json');try{const old=JSON.parse(fs.readFileSync(state,'utf8'));if(old.root===root&&alive(old.pid)){console.log(name+': proceso del lanzador ya activo.');return}}catch{}
 const log=fs.openSync(path.join(dir,name+'.log'),'a'),child=spawn(process.execPath,args,{cwd:root,env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'},detached:true,windowsHide:true,stdio:['ignore',log,log]})
 child.on('error',()=>console.error(name+': no se pudo iniciar; revisa Node y sus dependencias.'))
 if(child.pid){fs.writeFileSync(state,JSON.stringify({root,pid:child.pid,started:new Date().toISOString()}));child.unref();console.log(name+': iniciado; revisa .local/'+name+'.log.')}fs.closeSync(log)
}
async function available(){return new Promise(resolve=>{const socket=net.createConnection({host:'localhost',port:3000});socket.once('connect',()=>{socket.destroy();resolve(false)});socket.once('error',()=>resolve(true));socket.setTimeout(1500,()=>{socket.destroy();resolve(false)})})}
async function main(){
 if(!fs.existsSync(path.join(root,'.env.local')))throw new Error('Falta .env.local. No se ha iniciado ningún servicio.')
 if(!fs.existsSync(path.join(root,'node_modules/next/dist/bin/next')))throw new Error('Faltan dependencias locales. Consulta README.')
 if(await available()){
  if(!fs.existsSync(path.join(root,'.next/BUILD_ID')))throw new Error('Prepara una vez la versión de presentación con npm run build -- --webpack. Después vuelve a abrir el lanzador.')
  start('web',[require.resolve('next/dist/bin/next'),'start','--hostname','localhost','--port','3000'])
 }else console.log('El puerto local 3000 ya está ocupado. Comprueba que corresponde a Safe Race.')
 start('alerts',[path.join(__dirname,'local-alerts.cjs')])
 console.log('Abre http://localhost:3000 en Chrome o Edge. Acceso limitado a esta PC.')
 console.log('Si ya ejecutabas otro evaluador manualmente, conserva solo uno.')
}
main().catch(error=>{console.error(error.message);process.exitCode=1})

