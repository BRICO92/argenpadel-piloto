# Auditoría de control operativo — Etapa 7

Última revisión: 2026-11-11. Esta auditoría describe el estado observado; no autoriza aplicar migraciones ni modificar Producción. Se actualizará después de cada verificación live.

## Objetivo inmediato

Recuperar control técnico verificable de Supabase, GitHub y Vercel antes del primer acceso inicial. El primer acceso del superadministrador queda pausado hasta cerrar este bloque.

## Accesos y plataforma

| Servicio | Estado observado | Observación |
|---|---|---|
| GitHub | Administración confirmada | Repositorio privado `BRICO92/argenpadel-piloto`, usuario conectado con permiso `admin`, rama principal `main`. La consulta de reglas de protección/rulesets no estuvo disponible desde la conexión actual. |
| Vercel | Propietario confirmado | Proyecto `argenpadel-piloto`, vinculado al repositorio correcto. Equipo Hobby con un único integrante OWNER. El último intento de build informó límite diario; no se repitieron intentos manuales. |
| Supabase | Acceso operativo confirmado | Proyecto `ARGENPADEL PILOTO`, estado `ACTIVE_HEALTHY`, región `us-east-1`, PostgreSQL 17, organización en plan Free. |
| GitHub Actions | Secreto de auditoría disponible | El paso que exige `SUPABASE_DB_URL` pasó en la ejecución revisada. El valor no se lee ni se imprime. |

### Configuración de Vercel

Variables visibles por nombre, sin descifrar valores:
- `NEXT_PUBLIC_SUPABASE_URL`: Production, Preview y Development.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Production, Preview y Development.
- `NEXT_PUBLIC_SUPABASE_ENABLED`: sólo Preview de `fix/stage7-org-scope-foundation`.

No se observó una variable `service_role` en el inventario de Vercel. La integración de Supabase en Producción/Development sigue deshabilitada deliberadamente. Vercel usa Node 24.x y CI quedó alineado a Node 24.x.

## Contratos legacy y compatibilidad

### RPC transaccionales

Firmas actualmente desplegadas en Supabase:
- `persist_app_shared_state_batch(p_entries jsonb)`
- `create_tournament_transaction(p_tournament_id text, p_entries jsonb)`

Firmas tenant-aware preparadas:
- `persist_app_shared_state_batch(p_organization_id uuid, p_entries jsonb)`
- `create_tournament_transaction(p_organization_id uuid, p_tournament_id text, p_entries jsonb)`

La migración mantiene temporalmente las dos firmas antiguas como adaptadores `SECURITY INVOKER`. El resolvedor `private.current_legacy_org_id()` consulta la membresía de la sesión y exige exactamente una organización administrable. Sin sesión, sin membresía o con más de una organización, rechaza la operación. No usa metadata editable ni elige una organización por defecto. Cada adaptador delega en la RPC tenant-aware y conserva los permisos mínimos: sólo `authenticated`, nunca `anon` ni `service_role`.

La auditoría RPC ahora verifica las firmas nuevas, los adaptadores antiguos, el resolvedor, el `search_path`, los permisos y la delegación.

### Otras funciones legacy

- `public.tournament_org_id(uuid)`: SECURITY DEFINER, sólo `service_role`; la migración histórica ya retiró el acceso de `anon`/usuarios. No se encontraron llamadores en otras funciones ni en el código de la aplicación. Se conserva por ahora porque `track_functions = none`: no hay telemetría de llamadas que permita descartar un consumidor externo de `service_role`.
- `public.apply_padeliq_result(...)`: SECURITY DEFINER y sólo `service_role`; se conserva como contrato interno privilegiado.
- `public.record_match_point`, `undo_last_match_point`, `lock_match_score` y `generate_tournament_sessions`: wrappers SECURITY INVOKER que delegan en implementaciones protegidas de `private`; se conservan porque son contratos de aplicación, no duplicados peligrosos.
- `fixture_candidate_penalty` y los helpers de repetición de pareja/oponente consultan datos; pasan a ser sólo `authenticated`/`service_role`. Los siete helpers matemáticos IMMUTABLE permanecen como la única allowlist pública de `anon`.

### Acceso directo a tablas

No es seguro conservar los contratos globales antiguos de PostgREST después del aislamiento:
- `app_shared_state` pasa de clave global `state_key` a clave compuesta `(organization_id, state_key)`.
- `financial_transactions` pasa de `source_key` global a `(organization_id, source_key)`.
- `club_financial_config` pasa de `singleton_key` global a `(organization_id, singleton_key)`.
- Las finanzas y cierres pasan a requerir `organization_id`.

Mantener los índices únicos globales para aceptar `onConflict: "state_key"` o `onConflict: "source_key"` impediría que dos clubes usaran claves iguales y rompería el aislamiento. Por eso el cliente nuevo se actualiza antes de migrar el esquema; las RPC antiguas sí se pueden conservar de forma segura mediante adaptadores.

Se revisaron 13 rutas principales de la aplicación: no se detectaron operaciones directas de `app_shared_state` sin filtro/tenant ni claves de conflicto globales antiguas. Se agregó `test/organization-data-access-contract.test.mjs` para vigilar este contrato y las llamadas RPC tenant-aware.

## Índices: inventario y disposición

Estado observado en la base actual:
- 216 índices en `public`.
- 214 con `idx_scan = 0` en las estadísticas disponibles.
- 94 índices sin escaneos respaldan constraints.
- Performance Advisor: 117 avisos de índice no usado.
- De esos 117, 109 también cubren una columna que participa en una FK.
- Los 8 candidatos restantes no muestran esa cobertura FK.
- No se encontraron índices duplicados exactos.
- El tamaño total de índices ronda 1.8 MB.

El campo `pg_stat_database.stats_reset` está en `NULL` y la aplicación todavía no tiene carga multi-club real. Por eso `idx_scan = 0` no demuestra obsolescencia. No se deben eliminar índices de PK/UNIQUE/FK ni índices operativos sólo para bajar el contador del Advisor.

### Ocho candidatos sin cobertura FK detectada

| Índice | Disposición |
|---|---|
| `idx_banners_active` | Conservar hasta medir la consulta pública de banners. |
| `cash_closings_date_idx` | Reemplazar por `(organization_id, closing_date DESC)`; la migración ya crea el compuesto y retira el global. |
| `financial_transactions_payment_method_idx` | Conservar por ahora; no hay workload suficiente para justificar su retiro. |
| `financial_transactions_source_type_idx` | Reemplazar por `(organization_id, source_type, source_id)`; la migración ya crea el compuesto y retira el global. |
| `financial_transactions_transaction_date_idx` | Reemplazar por `(organization_id, transaction_date DESC)`; la migración ya crea el compuesto y retira el global. |
| `idx_matches_status_time` | Conservar para el ciclo de partidos y programación hasta medir carga real. |
| `idx_points_expiry` | Conservar para el ciclo de vencimiento de puntos. |
| `idx_tournaments_dates` | Conservar hasta validar consultas de calendario por organización. |

No se aplica ningún `DROP INDEX` en la base actual. Los tres retiros anteriores están escritos en la migración de aislamiento financiero y sólo ocurrirán cuando esa migración se apruebe y aplique en su ventana segura.

## Estado live de seguridad y datos

- Security Advisor: 0 lints (verificado nuevamente el 2026-11-11).
- Health Advisor: 0 lints (verificado nuevamente el 2026-11-11).
- Performance Advisor: 117 avisos `unused_index` (verificado nuevamente el 2026-11-11). No se borran en bloque: las estadísticas no tienen ventana de reset definida y la aplicación todavía no tiene carga representativa.
- La auditoría propia todavía detecta grants directos de `anon` (escritura, MAINTAIN, lecturas privadas, secuencias, RPC no allowlistadas y privilegios por defecto) y RPC transaccionales aún no migradas.
- La revisión live encontró `MAINTAIN` anónimo efectivo sobre 64 relaciones, además de defaults anónimos para `postgres` y para el rol administrado `supabase_admin`. La migración revoca los defaults editables por `postgres`, las escrituras y `MAINTAIN` en relaciones públicas, SELECT anónimo de tablas administrativas/financieras y deja sólo INSERT en métricas. En las secuencias de métricas conserva únicamente USAGE. El rol `supabase_admin` es superusuario administrado por Supabase; `postgres` no es superusuario ni miembro de `supabase_admin`, por lo que no puede modificar sus defaults. Se registran como advertencia administrada, no como cambio que debamos intentar forzar.
- Base sin usuarios Auth, organizaciones de aplicación, membresías, torneos ni filas de estado/finanzas.
- Las migraciones de aislamiento, RPC, vistas públicas y permisos anónimos siguen sin aplicarse.
- No hay backfill pendiente con datos: el preflight aborta si aparecen filas legacy sin propietario verificable.

## Corrección del contrato de auditoría de vistas

Las migraciones crean algunas vistas `security_invoker=false` que se mantienen deliberadamente sin SELECT para `anon` y `authenticated` hasta que se habilite su API pública. La auditoría anterior las rechazaba por el atributo de vista sin considerar sus grants efectivos. Se corrigió el criterio: sólo se considera error si una vista con privilegios de propietario también es legible por `anon` o `authenticated`. Se agregaron pruebas para ambos casos de exposición y para vistas cerradas. La regla no permite que una vista SECURITY DEFINER quede accesible a los roles de API.

## Bloqueos y orden de liberación

1. CI de código: la ejecución #918 (run ID 43096319757) quedó `queued` y la API de jobs devolvió lista vacía; no se declara aprobada ni fallida. La ejecución #914 (run ID 42982848270) terminó `failure` en un commit previo. Se corrigió el workflow para separar el control de código del estado de la base.
2. La auditoría live de Supabase compara la base ya migrada con el contrato final. Ejecutarla automáticamente antes de migrar produce fallos esperados por RPC y grants legacy todavía presentes; eso no es una prueba de la calidad del código. Se agregó `workflow_dispatch` y el job `live-supabase-audit` ahora sólo se ejecuta manualmente después de aplicar las migraciones. Sigue siendo estricto: no simula éxito ni oculta fallos.
3. Vercel: el último Preview READY corresponde al SHA `8e14412f3adcd614526d1892af1755a652f17dc7`, con 44 páginas generadas. Vercel lo reporta con `target: null`; no se considera Producción. El proyecto está vinculado al repositorio correcto y usa Node 24.x. El Preview está protegido por SSO.
4. Supabase: la consulta live de historial confirma que la última migración aplicada es `20261025021850`; las migraciones tenant-aware y de endurecimiento fechadas 10/11 de noviembre aún no están aplicadas. La base sigue sin usuarios Auth, organizaciones, membresías, torneos ni filas financieras/estado (todos los conteos consultados dieron cero).
5. Verificar el nuevo cliente en Preview del SHA exacto antes de cambiar claves únicas y grants de tablas.
6. Aplicar migraciones en orden validado, con preflight y auditoría posterior. No usar la base live para pruebas destructivas.
7. Completar pruebas E2E multi-organización y auditoría live verde.
8. Recién después reanudar el primer acceso, crear la organización inicial, probar invitaciones e integrar PR.

**No mergear PR #190 ni modificar Producción mientras alguno de estos controles siga pendiente.**
