import Link from 'next/link'
export default function Page(){return <main className="max-w-lg mx-auto p-8"><h1 className="text-2xl font-bold">El enlace no está disponible</h1><p>Puede haber vencido o haberse usado. Solicita un nuevo enlace.</p><Link href="/forgot-password" className="text-blue-700">Recuperar contraseña</Link><br/><Link href="/login">Volver al inicio de sesión</Link></main>}

