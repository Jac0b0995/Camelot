import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  checkAuditSql,
  checkDeviceSlotsSql,
  checkHeaders,
  checkStagingWorkflow,
  checkInv1,
  checkInv3,
  checkInv6,
  checkTheoryOfflineBoundary,
  checkWrangler,
  esModuloTeoria,
  listarArchivos,
} from './check-invariants.mjs'

// Datos sinteticos construidos en tiempo de ejecucion (no son datos reales).
const telFalso = '+' + '57' + '3' + '1'.repeat(9)
const mailFalso = ['alguien', 'empresa-real.co'].join('@')
const jwt = (role) => {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  return `${b({ alg: 'HS256' })}.${b({ role })}.firma`
}
const appOk = '<UpdateBanner />\n<AuthGate>'
const viteOk = "urlPattern: .supabase.co, handler: 'NetworkOnly'"
const base = { pwa: '', banner: '', app: appOk, vite: viteOk }

describe('INV-1', () => {
  it('permite marcador y correos de ejemplo', () => {
    expect(checkInv1([{ ruta: 'a.ts', texto: 'x +573000000000 y a@example.com' }])).toEqual([])
  })
  it('rechaza telefono real sin exponer el valor', () => {
    const r = checkInv1([{ ruta: 'a.ts', texto: telFalso }])
    expect(r).toEqual([{ regla: 'INV-1', archivo: 'a.ts' }])
    expect(JSON.stringify(r)).not.toContain(telFalso)
  })
  it('rechaza correo real', () => {
    expect(checkInv1([{ ruta: 'a.ts', texto: mailFalso }])).toHaveLength(1)
  })
})

describe('INV-3', () => {
  it('pasa con config correcta', () => expect(checkInv3(base)).toEqual([]))
  it('rechaza APIs prohibidas', () => {
    expect(checkInv3({ ...base, pwa: 'localStorage.x' })).toHaveLength(1)
    expect(checkInv3({ ...base, banner: 'caches.delete(1)' })).toHaveLength(1)
  })
  it('ignora menciones en comentarios', () => {
    expect(checkInv3({ ...base, pwa: '// no localStorage\n/* caches.delete */ x()' })).toEqual([])
  })
  it('rechaza orden invertido o banner ausente', () => {
    expect(checkInv3({ ...base, app: '<AuthGate><UpdateBanner />' })).toHaveLength(1)
    expect(checkInv3({ ...base, app: '<AuthGate>' })).toHaveLength(1)
  })
  it('rechaza falta de NetworkOnly', () => {
    expect(checkInv3({ ...base, vite: '.supabase.co' })).toHaveLength(1)
  })
})

describe('INV-3 frontera offline de teoria', () => {
  const chk = (texto) => checkTheoryOfflineBoundary([{ ruta: 'src/data/moves.ts', texto }])
  it('pasa con modulo puro y con menciones en comentarios', () => {
    expect(chk("import { wrap } from './theory/keyMath'\nexport const a = 1")).toEqual([])
    expect(chk('// usa fetch( y services/ aqui\n/* @supabase/ */ export const a = 1')).toEqual([])
  })
  it('rechaza services, supabase y fetch sin exponer el texto', () => {
    expect(chk("import { x } from '../services/api'")).toEqual([{ regla: 'INV-3', archivo: 'src/data/moves.ts' }])
    expect(chk("import '../services/efecto'")).toHaveLength(1)
    expect(chk("const m = await import('../services/x')")).toHaveLength(1)
    expect(chk("import { c } from '@supabase/supabase-js'")).toHaveLength(1)
    expect(chk('const r = await fetch(url)')).toHaveLength(1)
    expect(JSON.stringify(chk('fetch(secretoXYZ)'))).not.toContain('secretoXYZ')
  })
  it('esModuloTeoria cubre los modulos puros y normaliza separadores', () => {
    expect(esModuloTeoria('src\\data\\theory\\pitch.ts')).toBe(true)
    expect(esModuloTeoria('src/data/cabina.ts')).toBe(true)
    expect(esModuloTeoria('src/features/cabina/cabinaViewModel.ts')).toBe(true)
    expect(esModuloTeoria('src/features/library/libraryParser.ts')).toBe(true)
    expect(esModuloTeoria('src\\features\\library\\sanitize.ts')).toBe(true)
    expect(esModuloTeoria('src/features/pwa/iosInstall.ts')).toBe(true)
    expect(esModuloTeoria('src\\features\\pwa\\iosInstall.ts')).toBe(true)
    expect(esModuloTeoria('src/features/pwa/iosInstall.test.ts')).toBe(false)
    expect(esModuloTeoria('src/features/pwa/IosInstallBanner.tsx')).toBe(false)
    expect(esModuloTeoria('src/features/library/sanitize.test.ts')).toBe(false)
    expect(esModuloTeoria('src/data/moves.test.ts')).toBe(false)
    expect(esModuloTeoria('src/services/pwaService.ts')).toBe(false)
  })
  it('esModuloTeoria protege los modulos puros de crate (rutas POSIX y Windows)', () => {
    for (const f of ['crateEngine', 'crateViewModel', 'crateMessages', 'crateReducer', 'crateActions', 'crateFilterState', 'crateStatsView', 'crateIntents', 'crateBreaks']) {
      expect(esModuloTeoria(`src/features/crate/${f}.ts`)).toBe(true)
      expect(esModuloTeoria(`src\\features\\crate\\${f}.ts`)).toBe(true)
      expect(esModuloTeoria(`src/features/crate/${f}.test.ts`)).toBe(false)
      expect(esModuloTeoria(`src\\features\\crate\\${f}.test.ts`)).toBe(false)
    }
  })
  it('crate: useCrate.ts y *.tsx quedan libres para importar services/libraryFile', () => {
    for (const f of ['useCrate.ts', 'CrateView.tsx', 'CrateRow.tsx', 'CrateToolbar.tsx', 'CrateFilters.tsx']) {
      expect(esModuloTeoria(`src/features/crate/${f}`)).toBe(false)
      expect(esModuloTeoria(`src\\features\\crate\\${f}`)).toBe(false)
    }
  })
  it('crate: un modulo puro que importa services/, supabase o fetch falla INV-3 sin exponer texto', () => {
    const ruta = 'src/features/crate/crateEngine.ts'
    for (const texto of [
      "import { x } from '../../services/libraryFile'",
      "import { c } from '@supabase/supabase-js'",
      'await fetch(url)',
    ]) {
      expect(checkTheoryOfflineBoundary([{ ruta, texto }])).toEqual([{ regla: 'INV-3', archivo: ruta }])
    }
    expect(checkTheoryOfflineBoundary([{ ruta, texto: "import { a } from '../library/libraryParser'" }])).toEqual([])
  })
  it('INV-1 cubre archivos nuevos de data y features', () => {
    const r = checkInv1([
      { ruta: 'src/data/theory/x.ts', texto: telFalso },
      { ruta: 'src/features/cabina/cabinaViewModel.ts', texto: mailFalso },
    ])
    expect(r).toHaveLength(2)
  })
})

describe('INV-6', () => {
  it('rechaza sb_secret_ y JWT service_role', () => {
    const tok = 'sb_secret_' + 'a'.repeat(24)
    expect(checkInv6([{ ruta: 'a', texto: tok }], [])).toEqual([{ regla: 'INV-6', archivo: 'a' }])
    expect(checkInv6([{ ruta: 'b', texto: jwt('service_role') }], [])).toHaveLength(1)
  })
  it('acepta JWT anon', () => {
    expect(checkInv6([{ ruta: 'b', texto: jwt('anon') }], [])).toEqual([])
  })
  it('rechaza .env* trackeado salvo .env.example', () => {
    expect(checkInv6([], ['.env.example'])).toEqual([])
    expect(checkInv6([], ['.env'])).toHaveLength(1)
    expect(checkInv6([], ['.env.local'])).toHaveLength(1)
  })
})

describe('listarArchivos (trackeados + nuevos)', () => {
  it('quita duplicados, vacios y CRLF', () => {
    expect(listarArchivos('a.ts\r\nb.ts\r\na.ts\r\n\r\n', () => true)).toEqual(['a.ts', 'b.ts'])
  })
  it('descarta archivos borrados en disco y conserva rutas con tildes', () => {
    const r = listarArchivos('src/viejo.ts\nsrc/teoría/ñandú.ts', (f) => f !== 'src/viejo.ts')
    expect(r).toEqual(['src/teoría/ñandú.ts'])
  })
  it('un archivo nuevo en src/ con dato privado falla INV-1', () => {
    const [ruta] = listarArchivos('src/features/nuevo.ts', () => true)
    expect(checkInv1([{ ruta, texto: telFalso }])).toEqual([{ regla: 'INV-1', archivo: ruta }])
  })
})

describe('F4-01: deviceSlotPolicy es modulo puro (rutas POSIX y Windows)', () => {
  it('esModuloTeoria lo cubre; su test, el servicio y la UI quedan libres', () => {
    expect(esModuloTeoria('src/features/devices/deviceSlotPolicy.ts')).toBe(true)
    expect(esModuloTeoria('src\\features\\devices\\deviceSlotPolicy.ts')).toBe(true)
    expect(esModuloTeoria('src/features/devices/deviceSlotPolicy.test.ts')).toBe(false)
    expect(esModuloTeoria('src\\features\\devices\\deviceSlotPolicy.test.ts')).toBe(false)
    expect(esModuloTeoria('src/features/devices/DeviceLimitScreen.tsx')).toBe(false)
    expect(esModuloTeoria('src/services/deviceSlotService.ts')).toBe(false)
  })
  it('si importa services/, supabase o fetch falla INV-3 sin exponer texto', () => {
    const ruta = 'src/features/devices/deviceSlotPolicy.ts'
    for (const texto of [
      "import { deviceSlotService } from '../../services/deviceSlotService'",
      "import { c } from '@supabase/supabase-js'",
      'await fetch(url)',
    ]) {
      expect(checkTheoryOfflineBoundary([{ ruta, texto }])).toEqual([{ regla: 'INV-3', archivo: ruta }])
    }
    expect(checkTheoryOfflineBoundary([{ ruta, texto: "import type { Profile } from '../../types'" }])).toEqual([])
  })
})

const sqlOk = `
CREATE TABLE IF NOT EXISTS public.device_slots (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  device_type TEXT NOT NULL CHECK (device_type IN ('desktop', 'mobile')),
  device_id TEXT NOT NULL,
  CONSTRAINT a UNIQUE (user_id, device_type),
  CONSTRAINT b UNIQUE (user_id, device_id)
);
ALTER TABLE public.device_slots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.device_slots FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.device_slots TO authenticated;
CREATE POLICY "lee" ON public.device_slots FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "admin" ON public.device_slots FOR DELETE
  TO authenticated
  USING (public.is_admin());
CREATE OR REPLACE FUNCTION public.claim_device_slot(p TEXT, q TEXT, r TEXT, s BOOLEAN)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$ BEGIN PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0)); RETURN '{}'; END; $$;
REVOKE ALL ON FUNCTION public.claim_device_slot(TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_device_slot(TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;
`
const codigos = (r) => r.map((f) => f.detalle).sort()

describe('DEVICE-SLOTS-SQL (migracion 003)', () => {
  it('pasa con el esquema correcto', () => {
    expect(checkDeviceSlotsSql(sqlOk)).toEqual([])
  })
  it('ignora menciones prohibidas dentro de comentarios SQL', () => {
    expect(checkDeviceSlotsSql(`-- USING (true) TO anon service_role\n/* TO public */\n${sqlOk}`)).toEqual([])
  })
  it('rechaza RLS ausente, UNIQUE ausentes y cascada ausente', () => {
    expect(codigos(checkDeviceSlotsSql(sqlOk.replace('ENABLE ROW LEVEL SECURITY', 'DISABLE ROW LEVEL SECURITY')))).toEqual(['rls'])
    expect(codigos(checkDeviceSlotsSql(sqlOk.replace('UNIQUE (user_id, device_type)', 'UNIQUE (user_id)')))).toEqual(['unique-tipo'])
    expect(codigos(checkDeviceSlotsSql(sqlOk.replace('UNIQUE (user_id, device_id)', 'UNIQUE (device_id)')))).toEqual(['unique-device'])
    expect(codigos(checkDeviceSlotsSql(sqlOk.replace('ON DELETE CASCADE', '')))).toEqual(['cascade'])
  })
  it('rechaza politica abierta, acceso anon/public y service_role', () => {
    expect(codigos(checkDeviceSlotsSql(sqlOk + '\nCREATE POLICY "x" ON public.t FOR SELECT USING (true);'))).toEqual(['politica-abierta'])
    expect(codigos(checkDeviceSlotsSql(sqlOk + '\nGRANT SELECT ON public.t TO anon;'))).toEqual(['grant-anon'])
    expect(codigos(checkDeviceSlotsSql(sqlOk + '\nGRANT ALL ON public.t TO authenticated, public;'))).toEqual(['grant-anon'])
    expect(codigos(checkDeviceSlotsSql(sqlOk + '\nSELECT 1 WHERE role = service_role;'))).toEqual(['service-role'])
  })
  it('rechaza politicas de escritura sobre device_slots (solo la RPC escribe)', () => {
    for (const op of ['INSERT', 'UPDATE', 'ALL']) {
      const r = checkDeviceSlotsSql(sqlOk + `\nCREATE POLICY "w" ON public.device_slots FOR ${op}\n TO authenticated\n USING (auth.uid() = user_id);`)
      expect(codigos(r)).toEqual(['politica-escritura'])
    }
  })
  it('exige RPC SECURITY DEFINER con search_path, bloqueo y REVOKE', () => {
    expect(codigos(checkDeviceSlotsSql(sqlOk.replace('SECURITY DEFINER SET search_path = public', '')))).toEqual(['rpc-definer'])
    expect(codigos(checkDeviceSlotsSql(sqlOk.replace('pg_advisory_xact_lock', 'pg_sleep')))).toEqual(['rpc-lock'])
    expect(codigos(checkDeviceSlotsSql(sqlOk.replace('FROM PUBLIC, anon;\nGRANT EXECUTE', 'FROM PUBLIC;\nGRANT EXECUTE')))).toEqual(['rpc-revoke'])
  })
  it('archivo vacio (migracion ausente) falla y nunca imprime el texto', () => {
    const r = checkDeviceSlotsSql('')
    expect(r.length).toBeGreaterThan(5)
    expect(r.every((f) => f.regla === 'DEVICE-SLOTS-SQL')).toBe(true)
    expect(JSON.stringify(checkDeviceSlotsSql('TO anon secretoXYZ'))).not.toContain('secretoXYZ')
  })
  it('la ruta se informa tal cual (POSIX o Windows)', () => {
    expect(checkDeviceSlotsSql('', 'supabase\\migrations\\003_device_slots.sql')[0].archivo).toBe('supabase\\migrations\\003_device_slots.sql')
  })
})

describe('AUDIT-SQL (migracion 004)', () => {
  const real = readFileSync(new URL('../supabase/migrations/004_client_errors_admin_actions.sql', import.meta.url), 'utf8')
  const det = (sql) => checkAuditSql(sql).map((f) => f.detalle)
  it('pasa con la migracion real', () => {
    expect(checkAuditSql(real)).toEqual([])
  })
  it('ignora menciones prohibidas dentro de comentarios SQL', () => {
    expect(checkAuditSql(`-- USING (true) service_role GRANT INSERT ON public.admin_actions TO anon\n/* p_user_id */\n${real}`)).toEqual([])
  })
  it('exige RLS y REVOKE en ambas tablas', () => {
    expect(det(real.replace('ALTER TABLE public.client_errors ENABLE ROW LEVEL SECURITY', ''))).toEqual(['rls-client-errors'])
    expect(det(real.replace('ALTER TABLE public.admin_actions ENABLE ROW LEVEL SECURITY', ''))).toEqual(['rls-admin-actions'])
    expect(det(real.replace('REVOKE ALL ON TABLE public.admin_actions FROM PUBLIC, anon, authenticated', ''))).toEqual(['revoke-admin-actions'])
  })
  it('rechaza escritura directa o acceso anon sobre las tablas', () => {
    expect(det(real + '\nGRANT INSERT ON TABLE public.admin_actions TO authenticated;')).toContain('grant-escritura-auditoria')
    expect(det(real + '\nGRANT SELECT ON TABLE public.client_errors TO anon;')).toContain('grant-tabla-anon')
    expect(det(real + '\nCREATE POLICY "w" ON public.client_errors FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);')).toContain('politica-escritura')
    expect(det(real + '\nCREATE POLICY "d" ON public.admin_actions FOR DELETE TO authenticated USING (public.is_admin());')).toContain('politica-delete-auditoria')
    expect(det(real + '\nCREATE POLICY "x" ON public.client_errors FOR SELECT USING (true);')).toContain('politica-abierta')
    expect(det(real + '\nSELECT service_role;')).toEqual(['service-role'])
  })
  it('log_client_error: user_id del servidor, limite silencioso y sin PII', () => {
    expect(det(real.replace('p_message           TEXT,', 'p_message TEXT, p_user_id UUID,'))).toContain('log-user-id-argumento')
    expect(det(real.replace('IF v_recent >= 10 THEN RETURN; END IF;', "RAISE EXCEPTION 'limite';"))).toContain('log-excepcion')
    expect(det(real.replace('IF v_recent >= 60 THEN', 'IF v_recent >= 6000 THEN'))).toContain('log-limite-anon')
    expect(det(real.replace('v_recent  INTEGER;', 'v_recent INTEGER; email TEXT;'))).toContain('pii-en-reporte')
    expect(det(real.replace('REVOKE ALL ON FUNCTION public.log_client_error(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;', ''))).toEqual(['log-revoke'])
  })
  it('cada RPC admin exige is_admin, audita y revoca anon', () => {
    for (const fn of ['admin_credit_30_days', 'admin_set_access', 'admin_reset_devices', 'admin_set_whatsapp']) {
      expect(det(real.replace(new RegExp(`REVOKE ALL ON FUNCTION public\\.${fn}\\([^)]*\\) FROM PUBLIC, anon;`), ''))).toEqual([`${fn}-revoke`])
      expect(det(real + `\nGRANT EXECUTE ON FUNCTION public.${fn}(UUID) TO anon;`)).toContain(`${fn}-grant-anon`)
    }
    expect(det(real.replace("RAISE EXCEPTION 'No tienes permiso para cambiar el acceso'", 'NULL; --'))).toEqual([])
    expect(det(real.replace('IF NOT public.is_admin() THEN\n    RAISE EXCEPTION \'No tienes permiso para liberar dispositivos\'', 'IF FALSE THEN\n    RAISE EXCEPTION \'x\''))).toEqual(['admin_reset_devices-is-admin'])
    const ins = "INSERT INTO public.admin_actions (admin_id, action, target_id, details)\n  VALUES (auth.uid(), 'set_access', target_id, jsonb_build_object('status', p_status));"
    expect(real).toContain(ins)
    expect(det(real.replace(ins, 'NULL;'))).toEqual(['admin_set_access-audita'])
  })
  it('admin_set_access castea p_status al ENUM access_status_type (incidente 42804)', () => {
    expect(det(real.replace('p_status::public.access_status_type', 'p_status'))).toEqual(['admin_set_access-cast-enum'])
  })
  it('la auditoria del WhatsApp nunca guarda el telefono', () => {
    expect(det(real.replace("jsonb_build_object('configured', v_value <> '')", "jsonb_build_object('configured', true, 'phone', v_value)"))).toEqual(['whatsapp-sin-pii'])
    expect(det(real.replace("jsonb_build_object('configured', v_value <> '')", "jsonb_build_object('phone', v_value)"))).toEqual(['whatsapp-sin-pii'])
  })
  it('archivo vacio falla y nunca imprime el texto', () => {
    const r = checkAuditSql('')
    expect(r.length).toBeGreaterThan(10)
    expect(r.every((f) => f.regla === 'AUDIT-SQL')).toBe(true)
    expect(JSON.stringify(checkAuditSql('GRANT ALL ON public.admin_actions TO anon secretoXYZ'))).not.toContain('secretoXYZ')
  })
})

const ymlOk = `
concurrency:
  group: deploy-staging
jobs:
  ci:
    uses: ./.github/workflows/ci.yml
  deploy:
    needs: ci
    environment: staging
    steps:
      - run: npx --yes wrangler@4 deploy --name camelot-pwa-staging --assets=./dist
      - name: Smoke
        env:
          STAGING_SITE_URL: \${{ vars.STAGING_SITE_URL }}
        run: |
          if [ -z "\${STAGING_SITE_URL}" ]; then
            echo "::error::falta"
            exit 1
          fi
`

describe('STAGING (deploy-staging.yml)', () => {
  it('pasa con el workflow correcto', () => {
    expect(checkStagingWorkflow(ymlOk)).toEqual([])
  })
  it('ignora menciones en comentarios', () => {
    expect(checkStagingWorkflow(`# --name camelot-pwa  environment: production\n${ymlOk}`)).toEqual([])
  })
  it('rechaza desplegar como produccion (--name camelot-pwa sin -staging)', () => {
    const r = checkStagingWorkflow(ymlOk.replace('camelot-pwa-staging', 'camelot-pwa'))
    expect(codigos(r)).toEqual(['nombre-produccion', 'nombre-staging'])
    expect(checkStagingWorkflow(ymlOk + '\n      - run: wrangler deploy --name camelot-pwa --assets=./dist')).toHaveLength(1)
  })
  it('rechaza environment production, grupo de produccion y wrangler.toml', () => {
    expect(codigos(checkStagingWorkflow(ymlOk.replace('environment: staging', 'environment: production')))).toEqual(['environment-produccion', 'environment-staging'])
    expect(codigos(checkStagingWorkflow(ymlOk.replace('deploy-staging', 'deploy-production')))).toEqual(['grupo-produccion'])
    expect(codigos(checkStagingWorkflow(ymlOk + '\n      - run: cat wrangler.toml'))).toEqual(['wrangler-config'])
  })
  it('exige que el smoke test falle si STAGING_SITE_URL esta vacio', () => {
    expect(codigos(checkStagingWorkflow(ymlOk.replace('exit 1', 'exit 0')))).toEqual(['smoke-falla-si-vacio'])
    expect(codigos(checkStagingWorkflow(ymlOk.replaceAll('STAGING_SITE_URL', 'OTRA')))).toEqual(['smoke-falla-si-vacio', 'smoke-site-url'])
  })
  it('exige CI previo', () => {
    expect(codigos(checkStagingWorkflow(ymlOk.replace('needs: ci', '')))).toEqual(['necesita-ci'])
  })
  it('archivo ausente falla y la ruta se informa tal cual', () => {
    const r = checkStagingWorkflow('', '.github\\workflows\\deploy-staging.yml')
    expect(r.length).toBe(5)
    expect(r[0].archivo).toBe('.github\\workflows\\deploy-staging.yml')
  })
})

describe('WRANGLER', () => {
  it('detecta en disco o en git', () => {
    expect(checkWrangler([], () => false)).toEqual([])
    expect(checkWrangler(['wrangler.toml'], () => false)).toHaveLength(1)
    expect(checkWrangler([], (n) => n === 'wrangler.jsonc')).toHaveLength(1)
  })
})

describe('HEADERS (public/_headers)', () => {
  const ok = readFileSync('public/_headers', 'utf8')
  it('el archivo real pasa', () => {
    expect(checkHeaders(ok)).toEqual([])
  })
  it('rechaza si falta cada cabecera', () => {
    expect(codigos(checkHeaders(ok.replace('X-Content-Type-Options', 'X-Otra')))).toEqual(['nosniff'])
    expect(codigos(checkHeaders(ok.replace('Referrer-Policy', 'X-Otra')))).toEqual(['referrer-policy'])
    expect(codigos(checkHeaders(ok.replace('X-Frame-Options: DENY', 'X-Frame-Options: SAMEORIGIN')))).toEqual(['frame-deny'])
    expect(codigos(checkHeaders(ok.replace('Permissions-Policy', 'X-Otra')))).toEqual(['permissions-policy'])
  })
  it('rechaza si Permissions-Policy no desactiva una API', () => {
    expect(codigos(checkHeaders(ok.replace('usb=()', 'usb=(self)')))).toEqual(['permissions-usb'])
    expect(codigos(checkHeaders(ok.replace('camera=(), ', '')))).toEqual(['permissions-camera'])
  })
  it('rechaza si falta el bloque /*', () => {
    expect(codigos(checkHeaders(ok.replace('/*', '/app')))).toEqual(['bloque-global'])
  })
  it('archivo ausente falla y la ruta se informa tal cual', () => {
    const r = checkHeaders('', 'public\\_headers')
    expect(r.length).toBe(5)
    expect(r[0].archivo).toBe('public\\_headers')
  })
})
