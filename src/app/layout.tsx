import type {Metadata} from 'next'
import './globals.css'
export const metadata:Metadata={title:{default:'Safe Race | Seguimiento de carreras',template:'%s | Safe Race'},description:'Inscripciones, control de participantes, seguimiento GPS y coordinación de alertas en carreras.'}
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es" className="h-full antialiased"><body className="min-h-full flex flex-col"><a href="#contenido" className="sr-only focus:not-sr-only">Saltar al contenido</a>{children}</body></html>}
