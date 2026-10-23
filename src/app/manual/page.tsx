import Link from 'next/link'
import Manual from '@/components/UserManual'
import content from '@/content/manual.json'
export const metadata={title:'Manual de usuario'}
export default function ManualPage(){return <><header className="app-header no-print"><div className="app-header-inner"><Link href="/" className="brand">SAFE RACE<small>Manual de usuario</small></Link><nav><Link href="/organizer/events">Organizador</Link><Link href="/app/registrations">Corredor</Link><Link href="/">Inicio</Link></nav></div></header><Manual content={content}/></>}
