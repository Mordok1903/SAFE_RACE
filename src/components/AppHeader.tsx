"use client"
import Link from 'next/link'
import {usePathname} from 'next/navigation'
import {Activity,BookOpen,CalendarDays,Users,UserRound,ArrowLeftRight} from 'lucide-react'
import SignOut from '@/components/SignOut'
export default function AppHeader({owner,mode,name,organizer=true}:{owner:string;mode:'organizer'|'runner';name?:string;organizer?:boolean}){
 const path=usePathname(),isOrg=mode==='organizer'
 const links=isOrg?[{href:'/organizer/events',name:'Eventos',icon:CalendarDays},{href:'/organizer/members',name:'Equipo',icon:Users}]:[{href:'/app/registrations',name:'Mis inscripciones',icon:CalendarDays}]
 return <header className="app-header"><div className="app-header-inner"><Link href={isOrg?'/organizer/events':'/app/registrations'} className="brand"><span className="brand-symbol"><Activity size={23}/></span><span>SAFE RACE<small>{isOrg?'Panel organizador':'Espacio del corredor'}</small></span></Link><nav aria-label="Navegación principal">{links.map(item=><Link key={item.href} href={item.href} aria-current={path.startsWith(item.href)?'page':undefined}><item.icon size={17}/>{item.name}</Link>)}<Link href="/manual" aria-current={path==='/manual'?'page':undefined}><BookOpen size={17}/>Manual</Link><Link href={'/profile?next='+encodeURIComponent(path)}><UserRound size={17}/>{name||'Perfil'}</Link>{(isOrg||organizer)&&<Link href={isOrg?'/app/registrations':'/organizer/events'}><ArrowLeftRight size={17}/>{isOrg?'Vista corredor':'Vista organizador'}</Link>}<SignOut owner={owner}/></nav></div></header>
}
