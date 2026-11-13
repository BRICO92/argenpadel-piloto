# Auditoría individual de índices — Lote 02 (índices 31–60)

Fecha del corte: 2026-11-13. Fuente: catálogo live de Supabase, migración tenant-scope #190, código de Finanzas/Americano, funciones y políticas RLS live.

## Disposición individual

| # | Índice | Función comprobada / evidencia | Decisión |
|---:|---|---|---|
| 31 | `idx_elo_ratings_modality_id` | FK `modality_id` a `competition_modalities`; facilita mantenimiento y consultas por modalidad. | **Mantener** por FK. |
| 32 | `financial_transactions_payment_method_idx` | No respalda FK/constraint. La pantalla Finanzas obtiene hasta 100 movimientos por organización/fecha y calcula efectivo/transferencia en memoria; no filtra en SQL por `payment_method`. | **Retirar** en #190, sin reemplazo. |
| 33 | `financial_transactions_source_key_uidx` | UNIQUE parcial sobre `source_key IS NOT NULL`; el código usa `source_key` para idempotencia al registrar costos/operaciones, y la pantalla hace upsert con `onConflict: organization_id,source_key`. | **Reemplazar** por UNIQUE `(organization_id, source_key)` en #190 para que la idempotencia quede aislada por organización. Los NULL siguen admitidos múltiples veces. |
| 34 | `financial_transactions_source_type_idx` | No respalda FK/constraint. `source_type` y `source_id` se guardan como procedencia, pero las lecturas actuales no filtran por esos campos; el código resuelve idempotencia por `source_key`. El EXPLAIN sintético puede elegirlo para un filtro artificial por `source_type`, no demuestra consumidor real. | **Retirar sin reemplazo** en #190. Crear índice tenant-first sólo cuando exista una lectura server-side por origen. |
| 35 | `financial_transactions_transaction_date_idx` | La pantalla Finanzas consulta por `organization_id`, ordena `transaction_date DESC` y limita a 100 filas. | **Reemplazar** por `(organization_id, transaction_date DESC)` en #190. El EXPLAIN tenant-aware queda pendiente hasta que se apliquen las migraciones. |
| 36 | `idx_fixture_generations_generated_by` | FK `generated_by` a `profiles`; facilita mantenimiento de referencias del usuario generador. | **Mantener** por FK. |
| 37 | `idx_fixture_generations_tournament` | `(tournament_id, created_at DESC)`, FK a torneos `ON DELETE CASCADE`; la política RLS lee mediante join `tournaments.id = fixture_generations.tournament_id`. EXPLAIN eligió `Index Scan` y satisface filtro/orden. | **Mantener**; buen índice compuesto para historial por torneo. |
| 38 | `idx_fixture_violations_generation` | FK `fixture_generation_id` a `fixture_generations`, `ON DELETE CASCADE`; EXPLAIN eligió Bitmap Index Scan para buscar violaciones por generación. | **Mantener**. |
| 39 | `idx_fixture_violations_match_id` | FK `match_id` a `matches`, `ON DELETE CASCADE`. | **Mantener**. |
| 40 | `idx_fixture_violations_player_id` | FK `player_id` a `profiles`, `ON DELETE CASCADE`. | **Mantener**. |
| 41 | `idx_fixture_violations_tournament_id` | FK `tournament_id` a `tournaments`, `ON DELETE CASCADE`; política RLS deriva membresía por ese torneo. | **Mantener**. |
| 42 | `idx_invoices_organization_id` | FK `organization_id` a `organizations`, `ON DELETE CASCADE`; la tabla está restringida por RLS a superadmin. | **Mantener** por FK; no sumar columnas sin consulta administrativa comprobada. |
| 43 | `idx_invoices_subscription_id` | FK `subscription_id` a `subscriptions`, `ON DELETE SET NULL`. | **Mantener**. |
| 44 | `idx_match_live_points_server_player_id` | FK `server_player_id` a `profiles`; el RLS usa `match_id` mediante `private.match_org_id`, no este campo. El índice sigue evitando escaneos al actualizar/eliminar el perfil referenciado. | **Mantener** por FK. |
| 45 | `idx_match_live_points_server_team_id` | FK `server_team_id` a `teams`; el RLS usa `match_id`, no este campo. | **Mantener** por FK. |
| 46 | `idx_match_participants_player` | FK `player_id` a `profiles`, `ON DELETE CASCADE`; el índice único `(match_id, player_id)` no cubre este FK porque su primer campo es `match_id`. | **Mantener**; no es duplicado del índice único. |
| 47 | `uq_match_side_slot` | UNIQUE parcial `(match_id, side, team_slot) WHERE participated = true`. Protege la regla de negocio de no asignar dos jugadores activos al mismo slot/lado. El trigger `validate_match_participants` también cuenta participantes activos por `match_id` y limita dos por lado. No es una constraint catalogada porque la unicidad es parcial. | **Mantener obligatoriamente** como protección de integridad, aunque no aparezca en scans de lectura. |
| 48 | `idx_match_player_stats_player` | `(player_id, updated_at DESC)`, FK player `ON DELETE CASCADE`; EXPLAIN eligió `Index Scan` con orden por fecha al evitar Bitmap Scan. | **Mantener**; cubre FK y acceso cronológico por jugador. |
| 49 | `idx_match_player_stats_updated_by` | FK `updated_by` a `profiles`, `ON DELETE SET NULL`; facilita limpiar autoría de actualización. | **Mantener**. |
| 50 | `idx_match_players_player` | FK `player_id` a `profiles`; soporta consultas por jugador y mantenimiento de FK. | **Mantener**. |
| 51 | `idx_match_players_team_id` | FK `team_id` a `teams`. | **Mantener**. |
| 52 | `idx_match_point_events_created_by` | FK `created_by` a `profiles`, `ON DELETE SET NULL`. | **Mantener**. |
| 53 | `idx_match_point_events_match` | `(match_id, set_number, point_number)`, FK match `ON DELETE CASCADE`; la política de lectura relaciona eventos por `match_id`. EXPLAIN eligió `Index Scan` ordenado por set/punto sin Sort al desactivar Bitmap Scan. | **Mantener**; atiende el flujo de puntos y el orden natural del historial. |
| 54 | `idx_match_point_events_player` | FK `winning_player_id` a `profiles`, `ON DELETE SET NULL`. | **Mantener**. |
| 55 | `idx_match_rating_results_player` | `(player_id, calculated_at DESC)`, FK player `ON DELETE CASCADE`; permite localizar resultados de rating por jugador en orden cronológico. | **Mantener**. |
| 56 | `idx_match_replacement_requests_match_id` | FK `match_id` a `matches`, `ON DELETE CASCADE`; las políticas RLS usan `private.match_org_id(match_id)` y lectura/gestión por partido. EXPLAIN eligió Bitmap Index Scan. | **Mantener**. |
| 57 | `idx_match_replacement_requests_missing_player_id` | FK `missing_player_id` a `profiles`; facilita mantenimiento y búsqueda por jugador faltante. | **Mantener**. |
| 58 | `idx_match_replacement_requests_replacement_player_id` | FK `replacement_player_id` a `profiles`; facilita mantenimiento y búsqueda por reemplazante. | **Mantener**. |
| 59 | `idx_match_replacement_requests_requested_by` | FK `requested_by` a `profiles`; la política RLS permite al solicitante leer sus solicitudes y crear sólo las propias. | **Mantener**; coincide con el ámbito de propiedad. |
| 60 | `idx_match_reschedules_approved_by` | FK `approved_by` a `profiles`, `ON DELETE SET NULL`; evita escanear toda la tabla al limpiar aprobadores. | **Mantener**. |

## Observaciones técnicas del lote

1. **Finanzas:** se detectaron tres índices sin consulta real: `payment_method`, `source_type` y `cash_closings` por fecha. #190 elimina los tres caminos antiguos y no crea reemplazos especulativos. Se conservan los dos accesos que sí responden a código real: idempotencia por `(organization_id, source_key)` y listado por `(organization_id, transaction_date DESC)`.
2. **Integridad de partidos:** `uq_match_side_slot` es un índice de unicidad parcial que impone una regla de negocio. El Performance Advisor puede considerarlo sin uso de lectura, pero quitarlo permitiría duplicar slots activos. No se elimina.
3. **Índices compuestos:** `idx_fixture_generations_tournament`, `idx_match_player_stats_player` y `idx_match_point_events_match` incluyen filtros y ordenación útiles; EXPLAIN mostró caminos de índice cuando se probó el plan de acceso apropiado.
4. **FK:** los índices individuales restantes cubren referencias usadas por `CASCADE`, `SET NULL`, RLS o joins. No se deben sustituir por índices compuestos que no comiencen con la misma columna FK.
5. **Límite de evidencia:** las tablas siguen sin estadísticas de ANALYZE representativas; estos planes validan elegibilidad/estructura, no tiempos reales ni comportamiento bajo concurrencia.

## Resultado del lote

- 30/30 índices explicados.
- 26 se mantienen por FK, RLS, consulta compuesta o integridad de negocio.
- 4 se retiran/reemplazan en el diseño tenant-aware de #190: `payment_method`, `source_type`, `transaction_date` (reemplazo) y `source_key` (reemplazo único por tenant); la decisión de `source_type` y `payment_method` es sin reemplazo.
- No se aplica DDL live. La migración #190 sigue pendiente de CI y de la secuencia de aplicación autorizada.

