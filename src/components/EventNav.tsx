"use client"
import Link from 'next/link'
import {usePathname} from 'next/navigation'
import {LayoutDashboard,Map,TriangleAlert,Radio,Users,Route,Settings,FlaskConical,QrCode,Flag,ChevronLeft} from 'lucide-react'
import {Badge} from '@/components/Presentation'
import {label} from '@/lib/display'
export default function EventNav({id,name,status,role,canManage,canOperate}:{id:string;name:string;status:string;role:string;canManage:boolean;canOperate:boolean}){
 const path=usePathname(),root='/organizer/events/'+id
 const items=[{name:'Resumen',path:'',icon:LayoutDashboard},{name:'Mapa en vivo',path:'/live',icon:Map},{name:'Alertas',path:'/alerts',icon:TriangleAlert},{name:'Dispositivos',path:'/devices',icon:Radio},...(canManage?[{name:'Inscripciones',path:'/registrations',icon:Users},{name:'Ruta',path:'/route',icon:Route},{name:'Configuración',path:'/settings',icon:Settings},{name:'Demostración',path:'/demo',icon:FlaskConical}]:[]),...(canOperate?[{name:'Escáner QR',path:'/scanner',icon:QrCode},{name:'Llegadas y retiros',path:'/finish',icon:Flag}]:[])]
 return <aside className="event-sidebar"><Link href="/organizer/events" className="back-link"><ChevronLeft size={16}/>Mis eventos</Link><h2>{name}</h2><div className="flex flex-wrap gap-2 mb-3"><Badge code={status}/></div><p className="text-xs text-slate-500 mb-5">Tu rol: {label(role)}</p><nav aria-label="Secciones del evento">{items.map(item=><Link key={item.path} href={root+item.path} aria-current={path===root+item.path?'page':undefined}><item.icon size={18}/>{item.name}</Link>)}</nav><div className="sidebar-help"><strong>Antes de la partida</strong><p>Ruta guardada, corredor aprobado, check-in y evento en curso.</p><Link href="/manual#prueba-completa">Ver el recorrido paso a paso →</Link></div></aside>
}
