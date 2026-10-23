import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {requestOrigin} from '@/lib/navigation'

export async function POST(request: Request) {
  const supabase = await createClient()
  await supabase.auth.signOut({scope: 'local'})

  const origin=requestOrigin(request)
  return NextResponse.redirect(`${origin}/login`, {
    status: 302,
  })
}

