# Auditoría individual de índices — Etapa 7

## Objetivo

Dar una explicación verificable a cada índice de public: qué estructura mantiene, qué restricción protege, qué clave foránea ayuda a resolver, qué consulta real lo necesita, qué plan elige PostgreSQL, cuánto ocupa y qué evidencia falta antes de modificarlo.

No se eliminan índices para reducir el contador del Performance Advisor. Tampoco se considera que idx_scan = 0 sea prueba de inutilidad: depende del reinicio de estadísticas, volumen de datos, carga y rutas realmente ejercitadas.

## Herramienta reproducible

Ejecutar en modo de solo lectura:

    psql "$SUPABASE_DB_URL" -X -f scripts/audit-indexes.sql

El inventario informa definición completa, método, predicado parcial, expresiones, restricciones, claves foráneas cuyo prefijo coincide, validez, disponibilidad, tamaño, estadísticas de uso, estimación de filas y fechas de ANALYZE. Incluye totales y un control independiente de cobertura de claves foráneas. El script termina con ROLLBACK y no modifica objetos.

La prueba test/stage7-index-inventory.test.mjs protege el carácter read-only y los campos críticos del inventario.

## Corte live verificado — 2026-11-13

- Índices en public: **216**.
- Válidos, listos y live: **216**.
- Inválidos/no listos/no live: **0**.
- Índices que respaldan constraints: **96**.
- Índices ordinarios sin constraint asociada: **117**.
- Índices únicos no primarios sin constraint asociada: **3**.
- Con idx_scan = 0: **214**; con al menos un scan: **2**.
- Tamaño total: **1,826,816 bytes (aprox. 1.78 MiB)**.
- Performance Advisor: **117** avisos unused_index, nivel INFO.
- Claves foráneas públicas: **136**; cubiertas por un índice válido cuyo prefijo de columnas coincide en orden: **136**; sin cobertura: **0**.

Las estadísticas de escaneo son una fotografía de la ventana posterior al reset de estadísticas, no un historial vitalicio. Los planes EXPLAIN se deben interpretar junto con el tamaño estimado de tablas y la falta de carga multi-organización representativa. No se deben crear datos artificiales en Producción para forzar scans.

- **Hallazgo funcional abierto:** `idx_points_expiry` tiene un camino EXPLAIN válido, pero no se encontró job, cron, trigger, función ni ruta de aplicación que ejecute el barrido de vencimientos. La verificación read-only de Supabase del 2026-11-13 confirmó: tabla `tournament_points` sin filas (0 totales), sin triggers, extensión `pg_cron` no instalada y sin relación `cron.job`; la única política RLS observada es SELECT público con `is_active = true`. `expires_at` admite NULL y `is_active` tiene default `true`. Esto confirma que hoy no existe un mecanismo de expiración dentro de este proyecto Supabase, pero no define por sí solo la regla de negocio. No se modifica ni elimina el índice hasta aclarar si el ranking debe excluir automáticamente puntos vencidos.

## Auditoría de índices respaldados por constraints

- **Lote 05:** índices constraint-backed 1–24 documentados en `docs/stage7-index-audit-batch-05.md`.
- **Lote 06:** índices constraint-backed 25–48 documentados en `docs/stage7-index-audit-batch-06.md`.
- **Lote 07:** índices constraint-backed 49–72 documentados en `docs/stage7-index-audit-batch-07.md`.
- **Lote 08:** índices constraint-backed 73–96 documentados en `docs/stage7-index-audit-batch-08.md`.
- **Avance:** 96 de los 96 índices que respaldan PRIMARY KEY/UNIQUE revisados.
- Los PK/UNIQUE no se retiran por cero scans: sostienen integridad y reglas de negocio. Sólo se modifican cuando la clave global contradice el aislamiento tenant y se instala la nueva unicidad tenant-first dentro de la misma migración.
- En el lote 05 se preparan dos cambios tenant-aware: `app_shared_state_pkey` y `club_financial_config_singleton_key_key`; ambos siguen pendientes de migración controlada.

## Método de decisión individual

Para cada índice se registrará:

1. **Identidad:** tabla, nombre, definición exacta, tipo, predicado y columnas/expresiones.
2. **Integridad:** PK/UNIQUE/EXCLUDE, FK soportadas, validez y estado ready/live.
3. **Uso funcional:** rutas, RPC, vistas, políticas RLS, triggers, cron/jobs y consultas SQL del repositorio que coinciden con el prefijo.
4. **Plan:** EXPLAIN de consulta representativa, con filtros, orden, límite y tenant; nunca inferir rendimiento real sólo por el tipo de plan.
5. **Costo:** bytes, escrituras sobre tabla, selectividad/cardinalidad y solapamiento con otros índices.
6. **Decisión:** mantener, documentar, reemplazar, combinar, rediseñar o retirar; con justificación y prueba.
7. **Validación:** test de migración, CI, Preview cuando corresponda y verificación live posterior autorizada.

### Estados permitidos

- **Protegido por constraint:** no se retira como optimización ordinaria.
- **Cobertura FK:** se mantiene o se sustituye por otro índice con el mismo prefijo útil antes de retirar el actual.
- **Consulta comprobada:** se conserva o mejora según EXPLAIN y patrón real.
- **Candidato sin consumidor localizado:** queda en investigación; no se borra hasta revisar código, SQL, RLS, funciones y carga.
- **Redundante confirmado:** sólo se retira si no respalda constraint/FK y se demuestra que otro índice cubre las consultas.
- **Tenant-scope pendiente:** se revalida tras aplicar las migraciones de aislamiento, nunca contra un esquema que todavía no tiene organization_id.

## Cambios ya preparados en PR #190

La migración 20261110020000_scope_shared_state_and_finance_by_org.sql prepara índices tenant-first para consultas por organización:
- finanzas por (organization_id, transaction_date DESC);
- idempotencia financiera por `(organization_id, source_key)`; no se crea índice por `source_type/source_id`, porque no existe una consulta SQL actual que filtre por esos metadatos;
- cierres por (organization_id, closing_date DESC);
- torneos por (organization_id, starts_at, ends_at).

También retira las rutas globales reemplazadas y `financial_transactions_payment_method_idx`, porque la pantalla actual trae hasta 100 transacciones por organización/fecha y calcula los medios de pago en memoria: no existe un filtro SQL por ese campo. La migración tampoco crea un índice por `source_type/source_id`: la idempotencia actual usa `(organization_id, source_key)` y no hay una lectura SQL por esos metadatos. Si se incorpora un filtro server-side en el futuro, se reevaluará un índice tenant-first.

Estos cambios siguen siendo migraciones pendientes, no cambios live. Se revalidarán con EXPLAIN después de la migración y antes de considerar cerrado el bloque.

## Avance de revisión individual — 2026-11-13

- **Lote 01:** índices 1–30 de los no asociados directamente a constraints, documentados individualmente en `docs/stage7-index-audit-batch-01.md`.
- **Lote 02:** índices 31–60 documentados individualmente en `docs/stage7-index-audit-batch-02.md`.
- **Lote 03:** índices 61–90 documentados individualmente en `docs/stage7-index-audit-batch-03.md`.
- **Lote 04:** índices 91–120 documentados individualmente en `docs/stage7-index-audit-batch-04.md`.
- **Avance:** 120 de los 120 índices sin constraint asociada revisados; comienza la auditoría individual de los 96 constraint-backed. La revisión de los 96 constraint-backed continúa por separado.
- **Decisiones programadas en PR #190:** retirar sin reemplazo `cash_closings_date_idx`, `financial_transactions_payment_method_idx` y `financial_transactions_source_type_idx`; reemplazar la unicidad global de `source_key` por unicidad tenant-first `(organization_id, source_key)`; reemplazar el índice global de fecha financiera por `(organization_id, transaction_date DESC)`; reemplazar `idx_org_members_user` por `(user_id, role)` para alinear `private.is_superadmin()` con sus dos filtros sin perder cobertura FK. La migración nueva está en #190. No se crea un índice sustituto por `source_type/source_id` porque no existe consumidor SQL actual.
- **No se aplicó DDL live.** Hasta que se autoricen y ejecuten las migraciones, el catálogo live conserva su inventario anterior.

## Próxima secuencia

1. Exportar el inventario completo y segmentarlo por tabla/función.
2. Revisar primero todos los índices no constraint-backed y los 117 avisos, contrastándolos con código y SQL.
3. Auditar por separado los 96 índices constraint-backed para explicar cada constraint y sus efectos.
4. Probar planes de consulta representativos, priorizando tablas de torneos, partidos, ranking, resultados, finanzas, galería y estado compartido.
5. Revalidar todos los índices tenant-first después de la migración de organización.
6. Actualizar este ledger con una disposición individual para los 216; no cerrar el trabajo con un resumen agregado.

## Límites

Este documento no afirma que todos los índices estén óptimos ni que todos los avisos sean inocuos. Confirma únicamente el estado catalogado arriba y define una herramienta repetible para profundizar. No se ejecutó DDL live.
