"use client"
import {createContext,useContext,useEffect,Suspense} from 'react'
import {usePathname,useSearchParams} from 'next/navigation'
import {safeNext} from '@/lib/navigation'
import {workspaceKey} from '@/lib/drafts'
const OwnerContext=createContext<string|null>(null)
export function useWorkspaceOwner(){return useContext(OwnerContext)}
function RememberPage({owner}:{owner:string}){
 const path=usePathname(),params=useSearchParams(),query=params.toString()
 useEffect(()=>{
  const current=safeNext(path+(query?'?'+query:''),'')
  if(current&&!path.startsWith('/profile')){try{localStorage.setItem(workspaceKey(owner,'last-page'),current)}catch{}}
 },[owner,path,query])
 return null
}
export default function WorkspaceProvider({owner,children}:{owner:string;children:React.ReactNode}){
 return <OwnerContext.Provider value={owner}><Suspense fallback={null}><RememberPage owner={owner}/></Suspense>{children}</OwnerContext.Provider>
}

