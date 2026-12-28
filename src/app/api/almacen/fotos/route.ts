import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

const BUCKET = 'almacen-fotos'

export async function POST(request: NextRequest) {
  const supabase = createAdminClient()

  // Crear bucket si no existe
  await supabase.storage.createBucket(BUCKET, { public: true }).catch(() => { /* ya existe */ })

  const form = await request.formData()
  const file = form.get('foto') as File | null
  if (!file) return NextResponse.json({ error: 'No se recibió imagen' }, { status: 400 })

  const bytes  = await file.arrayBuffer()
  const buffer = Buffer.from(bytes)
  const ext    = file.name.split('.').pop() ?? 'jpg'
  const nombre = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`

  const { error } = await supabase.storage.from(BUCKET).upload(nombre, buffer, {
    contentType: file.type || 'image/jpeg',
    upsert: false,
  })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(nombre)
  return NextResponse.json({ url: publicUrl })
}
