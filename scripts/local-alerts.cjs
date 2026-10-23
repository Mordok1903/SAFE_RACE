/* eslint-disable @typescript-eslint/no-require-imports -- Standalone CommonJS supervisor for Windows. */
// Sole entry for the local launcher. Never prints environment values.
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process')
const root=path.resolve(__dirname,'..'),lock=path.join(root,'.local','alerts.lock')
try{const existing=JSON.parse(fs.readFileSync(lock,'utf8'));try{process.kill(existing.pid,0);console.log('El evaluador del lanzador ya está activo.');process.exit(0)}catch{}}catch{}
fs.writeFileSync(lock,JSON.stringify({pid:process.pid,started:new Date().toISOString()}))
const child=spawn(process.execPath,['--import',require.resolve('tsx'),'--env-file=.env.local',path.join(root,'scripts','alerts-worker.ts')],{cwd:root,stdio:'inherit',windowsHide:true})
child.on('exit',code=>{try{fs.unlinkSync(lock)}catch{}process.exitCode=code??1})
child.on('error',()=>{try{fs.unlinkSync(lock)}catch{}console.error('No se pudo iniciar el evaluador.');process.exitCode=1})

