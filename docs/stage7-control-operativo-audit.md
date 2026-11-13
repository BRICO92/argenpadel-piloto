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
| `idx_banners_active` | Mantener: la política RLS pública filtra estado/vigencia y EXPLAIN elige el índice. |
| `cash_closings_date_idx` | Retirar sin reemplazo: la aplicación sólo inserta cierres; no existe consulta/listado por fecha ni FK que requiera este índice. |
| `financial_transactions_payment_method_idx` | Retirar: la pantalla calcula el medio de pago en memoria y no filtra por esa columna en SQL. |
| `financial_transactions_source_type_idx` | Retirar sin reemplazo: no hay lectura SQL por `source_type/source_id`; la idempotencia usa `(organization_id, source_key)`. |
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


## Corte operativo actualizado — 2026-11-11, commit e856d22

Este corte **reemplaza los estados de CI y Preview históricos** descritos en las secciones anteriores. No cambia las restricciones de no migrar/no promover/no habilitar primer acceso.

- PR #190 continúa abierto, en borrador y sin merge. HEAD verificado: `e856d22c91a82cdf9fe1a0d5a31096a3ec7cb5a8`.
- GitHub Actions ejecución #936: `SUCCESS` sobre ese SHA. Pasaron instalación, TypeScript, ESLint, pruebas unitarias, auditoría estática, build y Playwright E2E.
- Vercel Preview: `READY` para el mismo SHA. Producción sigue `READY` en `41aff8f60ea38412465e8fe3fd2087ec10bca30d`; no se promovió ningún Preview.
- `NEXT_PUBLIC_SUPABASE_ENABLED` continúa limitado a Preview de `fix/stage7-org-scope-foundation`; Producción y Development siguen deshabilitados deliberadamente.
- Security Advisor: 0; Health Advisor: 0; Performance Advisor: 117 avisos `unused_index`.
- Historial live de migraciones: última aplicada `20261025021850`. Las migraciones tenant-aware y de endurecimiento anónimo siguen pendientes. No se ejecutó ninguna migración nueva.
- Datos live comprobados: Auth users 0, organizaciones 0, membresías 0, torneos 0 y tablas de estado/finanzas sin filas. No se generó enlace inicial ni se habilitó el primer acceso.
- Se corrigieron aserciones de pruebas que no contemplaban el orden real de delegación RPC ni los saltos de línea del SQL. Se reforzó el bootstrap SQL para volver a comprobar que exista exactamente una identidad en `auth.users`.
- La Edge Function de alta de organizaciones ahora conserva cuentas Auth preexistentes si falla el alta del club/membresía, limita CORS a orígenes HTTPS de ArgenPadel y usa el origen validado para el enlace de activación. La Edge Function de bootstrap corrige su respuesta CORS exitosa y admite previews del proyecto. **Estos cambios están en GitHub; todavía no se desplegaron en Supabase.**
- El workflow se actualiza a `actions/checkout@v7`, `actions/setup-node@v7` y `actions/cache@v6`, todos con runtime Node 24, para retirar las advertencias de acciones antiguas basadas en Node 20. Requiere una última ejecución de CI sobre el nuevo SHA.

### Puertas que siguen cerradas

1. Esperar CI completo y Preview READY del SHA posterior a este corte.
2. Revisar preflight, orden y reversión de las migraciones; aplicarlas sólo con validación explícita y sin datos legacy que deban asignarse por suposición.
3. Desplegar las Edge Functions corregidas sólo después de validar sus variables y dependencias.
4. Ejecutar auditoría RPC/RLS live después de migrar.
5. Resolver E2E cloud multi-organización sin crear cuentas reales ni saltar confirmación de correo; si hace falta una fixture temporal, solicitar autorización antes.
6. Recién entonces habilitar primer acceso, integrar PR y promover a Producción.


## Corte operativo actualizado — 2026-11-12, revisión de migraciones

- PR #190 sigue abierto, en borrador y sin merge. HEAD actual: `f1ae112273306847e82ff27caf9c10106ed74b77`.
- CI #1122 detectó una falla real en la migración RPC: el trigger de inmutabilidad estaba incompleto. La definición fue reconstruida, se añadieron los dos triggers (estado compartido y torneos) y se eliminaron definiciones RPC duplicadas. La prueba también detectó una aserción demasiado estricta sobre el salto de línea de un REVOKE; se normalizó el SQL.
- Se encontró que el auditor RPC no contemplaba el bootstrap SECURITY DEFINER inicial y que su `search_path` incluía innecesariamente el esquema `auth`. El bootstrap usa ahora `public, pg_temp` y el auditor comprueba expresamente que sólo `authenticated` pueda ejecutarlo.
- La ejecución #1125 falló antes de estos últimos cambios por la aserción del REVOKE. El nuevo SHA aún requiere CI completo; no se declara verde hasta verlo finalizado.
- Vercel: Preview READY confirmado en SHA `d0ab9d1b57add3555ca07faaa4d0a75ec5683e9d`, con el mismo código de aplicación; los commits posteriores sólo modifican migraciones/auditorías. Vercel rechaza builds nuevos por límite diario del plan Hobby. Producción continúa READY en `41aff8f60ea38412465e8fe3fd2087ec10bca30d`; no se modificó.
- Supabase sigue en la última migración aplicada `20261025021850`. No se aplicó ninguna de las ocho migraciones. Los conteos de Auth, organizaciones, membresías, torneos, estado y finanzas siguen en cero. PostgreSQL live es 17.6.
- El preflight confirmó que existen las políticas e índices que las migraciones esperan modificar. Las tablas que reciben claves compuestas están vacías; no hay backfill ni asignación automática de datos legacy.

### Puertas aún cerradas

1. CI completo sobre el SHA actual, incluyendo las pruebas SQL estáticas y auditorías.
2. Validación transaccional en seco de las ocho migraciones en su orden exacto.
3. Aplicación real, una por una, con verificación de historial, funciones, triggers, permisos, políticas y vistas tras cada bloque.
4. Auditorías RPC/RLS live; no considerar suficiente el CI porque el job live permanece manual y omitido en PR.
5. Pruebas cloud de aislamiento entre dos organizaciones antes de cerrar Etapa 7.
6. No mergear, no promover a Producción y no habilitar primer acceso hasta completar esos controles.


## Corte de auditoría de índices — 2026-11-13

- Se volvió a ejecutar inventario de índices y EXPLAIN read-only sobre el esquema live. Las tablas de negocio continúan sin filas estimadas y sin `ANALYZE`/`AUTOANALYZE`; por ello `idx_scan = 0` no es evidencia suficiente para retirar índices.
- Se ejecutaron planes de consulta representativos: `idx_banners_active` es elegido para estado/vigencia; `idx_matches_status_time` es elegido para estado de partido y orden por horario; `idx_points_expiry` es elegido para vencimiento de puntos activos. Son candidatos funcionales confirmados por el planner, aunque el entorno vacío impide medir rendimiento real.
- `cash_closings_date_idx` puede servir para un ORDER BY sintético, pero el código actual sólo inserta el cierre y recupera la fila insertada; no hay pantalla/consulta de historial ni FK que lo use. La migración #190 lo elimina sin crear un índice tenant-first especulativo. Si se implementa historial, se diseñará el índice a partir de sus filtros y orden reales.
- El plan de torneos usa hoy `idx_tournaments_org_status` para el filtro por organización, pero necesita ordenar aparte por `starts_at`. La migración #190 reemplaza `idx_tournaments_dates` por `tournaments_organization_dates_idx (organization_id, starts_at, ends_at)`, que alinea el prefijo con el filtro tenant y la ordenación temporal. Revalidar EXPLAIN tras migración y con estadísticas representativas.
- `financial_transactions_payment_method_idx` permite un Index Scan si se consulta directamente por `payment_method`, pero la pantalla Finanzas trae un lote acotado de movimientos y calcula efectivo/banco en memoria; no filtra por medio de pago en SQL. Se agrega a la migración #190 su retiro, junto con una prueba estática que documenta la decisión. Si luego se agrega filtrado server-side, se reevaluará un índice compuesto tenant-first, no se restaurará ciegamente el índice global.
- La consulta tenant-aware de `financial_transactions` no puede probarse contra el esquema live actual porque `organization_id` todavía no existe; hacerlo fallar es lo esperado antes de la migración. La migración conserva únicamente `(organization_id, transaction_date DESC)` para el listado real acotado por organización y fecha. No crea un compuesto por `source_type/source_id`: el código usa `source_key` para idempotencia y no filtra lecturas por esos metadatos.
- No se aplicó DDL a Supabase. Los cambios anteriores sólo se proponen en la rama PR #190 y requieren CI/Preview, aplicación autorizada de migraciones y EXPLAIN posterior.
