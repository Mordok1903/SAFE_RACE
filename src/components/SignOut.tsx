"use client"
import {clearWorkspace} from '@/lib/drafts'
import {Button} from '@/components/ui/button'
export default function SignOut({owner}:{owner:string}){
 function clear(){try{clearWorkspace(localStorage,owner);clearWorkspace(sessionStorage,owner)}catch{}}
 return <form action="/logout" method="post" onSubmit={clear}><Button variant="ghost" size="sm" type="submit">Salir</Button></form>
}


