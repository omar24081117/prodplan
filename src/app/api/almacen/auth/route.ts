import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const ROLES_PRIVILEGIADOS = ['Gerencia', 'Director', 'Almacenista']

export async function POST(request: NextRequest) {
  const { cedula } = await request.json()
  if (!cedula) return NextResponse.json({ error: 'Cédula requerida' }, { status: 400 })

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('personal')
    .select('cedula, nombre, rol, activo')
    .eq('cedula', cedula.trim())
    .eq('activo', true)
    .single()

  if (error || !data) return NextResponse.json({ error: 'Cédula no encontrada o inactivo' }, { status: 404 })

  return NextResponse.json({
    usuario: {
      cedula:        data.cedula,
      nombre:        data.nombre,
      rol:           data.rol,
      is_privileged: ROLES_PRIVILEGIADOS.includes(data.rol),
    }
  })
}
