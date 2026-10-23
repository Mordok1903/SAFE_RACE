import {safeNext} from './navigation'
export interface StorageLike{getItem(key:string):string|null;setItem(key:string,value:string):void;removeItem(key:string):void;readonly length?:number;key?(index:number):string|null}
const PREFIX='safe-race:v1:'
const MAX_AGE=7*24*60*60*1000
export function workspaceKey(owner:string,scope:string){return PREFIX+encodeURIComponent(owner)+':'+scope}
export function saveDraft(storage:StorageLike,owner:string,scope:string,base:string,value:unknown,now=Date.now()){
 if(!owner)return false
 try{storage.setItem(workspaceKey(owner,scope),JSON.stringify({version:1,owner,base,at:now,value}));return true}catch{return false}
}
export function readDraft<T>(storage:StorageLike,owner:string,scope:string,base:string,validate:(value:unknown)=>value is T,now=Date.now()):T|null{
 if(!owner)return null
 try{const raw=storage.getItem(workspaceKey(owner,scope));if(!raw)return null
 const saved=JSON.parse(raw)
 if(saved.version!==1||saved.owner!==owner||saved.base!==base||!Number.isFinite(saved.at)||now-saved.at>MAX_AGE||saved.at>now+60000||!validate(saved.value)){storage.removeItem(workspaceKey(owner,scope));return null}
 return saved.value as T
 }catch{return null}
}
export function removeDraft(storage:StorageLike,owner:string,scope:string){try{storage.removeItem(workspaceKey(owner,scope))}catch{}}
export function clearWorkspace(storage:StorageLike,owner:string){
 const prefix=workspaceKey(owner,'')
 try{const keys=Array.from({length:storage.length||0},(_,i)=>storage.key?.(i)).filter((k):k is string=>!!k&&k.startsWith(prefix));keys.forEach(k=>storage.removeItem(k))}catch{}
}
export function sensitiveField(name:string){return /password|passwd|token|secret|credential|authorization/i.test(name)}
export function resumePath(storage:StorageLike,owner:string,fallback:string){
 try{return safeNext(storage.getItem(workspaceKey(owner,'last-page')),fallback)}catch{return fallback}
}

