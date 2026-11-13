# Auditoría individual de índices — Lote 04 (índices 91–120)

Fecha del corte: 2026-11-13. Fuente: catálogo live, funciones privadas/públicas, vistas, RLS y EXPLAIN.

## Disposición individual

| # | Índice | Función comprobada / evidencia | Decisión |
|---:|---|---|---|
| 91 | `idx_player_modalities_modality_id` | FK `modality_id` a `competition_modalities`. | **Mantener**. |
| 92 | `idx_ranking_modality_date` | `(modality_id, snapshot_date DESC)`, FK modality; EXPLAIN eligió `Index Scan` para snapshots por modalidad en orden descendente. | **Mantener**; índice compuesto con filtro y orden alineados. |
| 93 | `idx_ranking_snapshots_category_id` | FK `category_id` a `competition_categories`. | **Mantener**. |
| 94 | `idx_registrations_approved_by` | FK `approved_by` a `profiles`, `ON DELETE SET NULL`. | **Mantener**. |
| 95 | `idx_registrations_captain_id` | FK `captain_id` a `profiles`. La vista `tournament_player_rating` une perfiles por `captain_id`. | **Mantener**; FK y relación de vista. |
| 96 | `idx_registrations_tc_status` | `(tournament_category_id, status)`, FK category `ON DELETE CASCADE`; la vista `tournament_player_rating` filtra `status='APPROVED'`. EXPLAIN usó ambas columnas como `Index Cond`. | **Mantener**; acceso funcional comprobado. |
| 97 | `idx_sponsors_organization_id` | FK `organization_id` a `organizations`, `ON DELETE CASCADE`. | **Mantener**. |
| 98 | `idx_subscriptions_organization_id` | FK `organization_id` a `organizations`, `ON DELETE CASCADE`. | **Mantener**. |
| 99 | `idx_subscriptions_plan_id` | FK `plan_id` a `subscription_plans`. | **Mantener**. |
| 100 | `idx_team_members_player` | FK `player_id` a `profiles`, `ON DELETE CASCADE`; permite localizar equipos/relaciones de un jugador. | **Mantener**. |
| 101 | `idx_teams_registration_id` | FK `registration_id` a `registrations`, `ON DELETE SET NULL`. | **Mantener**. |
| 102 | `idx_teams_tc` | FK `tournament_category_id` a `tournament_categories`, `ON DELETE CASCADE`. | **Mantener**. |
| 103 | `idx_tournament_categories_category_id` | FK `category_id` a `competition_categories`. | **Mantener**. |
| 104 | `idx_tournament_categories_modality_id` | FK `modality_id` a `competition_modalities`. | **Mantener**. |
| 105 | `idx_tournament_opponent_history_player_a_id` | FK `player_a_id` a `profiles`, `ON DELETE CASCADE`. La función `padeliq_opponent_repeat_penalty` consulta la pareja normalizada y el torneo; la unicidad compuesta de historial atiende esa búsqueda, mientras este índice conserva cobertura FK individual. | **Mantener**. |
| 106 | `idx_tournament_opponent_history_player_b_id` | FK `player_b_id` a `profiles`, `ON DELETE CASCADE`; la clave compuesta del historial no reemplaza esta cobertura FK. | **Mantener**. |
| 107 | `idx_tournament_pair_history_player_a_id` | FK `player_a_id` a `profiles`, `ON DELETE CASCADE`; la función `padeliq_partner_repeat_penalty` usa el historial de pareja. | **Mantener**. |
| 108 | `idx_tournament_pair_history_player_b_id` | FK `player_b_id` a `profiles`, `ON DELETE CASCADE`. | **Mantener**. |
| 109 | `idx_points_expiry` | `(expires_at, is_active)`. EXPLAIN usa el índice para un barrido de puntos activos vencidos. Sin embargo, no se encontró función, trigger, vista, job `pg_cron` ni ruta de aplicación que ejecute ese barrido; la única política RLS pública filtra `is_active=true`. | **Mantener provisionalmente como ruta de expiración prevista; no optimizar ni borrar hasta resolver la regla funcional.** Hallazgo asociado: hoy no se ve un proceso que marque `is_active=false` al vencer, por lo que podrían quedar puntos vencidos activos. |
| 110 | `idx_points_player_date` | `(user_id, earned_at DESC)`, FK user `ON DELETE CASCADE`; EXPLAIN eligió `Index Scan` para historial de puntos por jugador en orden temporal. | **Mantener**. |
| 111 | `idx_tournament_points_tournament_category_id` | FK `tournament_category_id` a `tournament_categories`, `ON DELETE SET NULL`. | **Mantener**. |
| 112 | `idx_tournament_points_tournament_id` | FK `tournament_id` a `tournaments`, `ON DELETE CASCADE`. | **Mantener**. |
| 113 | `idx_rounds_tc` | FK `tournament_category_id` a `tournament_categories`, `ON DELETE CASCADE`; mantiene acceso por categoría y cascadas de ronda. | **Mantener**. |
| 114 | `idx_tournament_seeds_player_id` | FK `player_id` a `profiles`, `ON DELETE CASCADE`; el índice único de seeds que empieza por torneo no sustituye esta cobertura por jugador. | **Mantener**. |
| 115 | `idx_sessions_tournament_date` | `(tournament_id, scheduled_date)`, FK tournament `ON DELETE CASCADE`; EXPLAIN eligió `Index Scan` para sesiones de un torneo ordenadas por fecha. La función `generate_tournament_sessions` crea sesiones por torneo/semana. | **Mantener**. |
| 116 | `idx_tournaments_created_by` | FK `created_by` a `profiles`, `ON DELETE SET NULL`. | **Mantener**. |
| 117 | `idx_tournaments_dates` | Índice global `(starts_at, ends_at)` sin FK. La aplicación lista torneos por organización y fecha; el filtro tenant debe ser el prefijo. | **Reemplazar** en #190 por `(organization_id, starts_at, ends_at)`; revalidar EXPLAIN post-migración. |
| 118 | `idx_tournaments_org_status` | `(organization_id, status)`, FK organization `ON DELETE CASCADE`; el plan live actual lo usa para filtrar torneos por organización. | **Mantener**; no es redundante con el índice tenant-fecha, porque atiende el filtro por estado. |
| 119 | `idx_tournaments_public_slug` | UNIQUE parcial sobre `public_slug IS NOT NULL`; garantiza slugs públicos no duplicados y permite búsquedas por slug sin indexar NULLs. | **Mantener** como regla de unicidad/identidad pública. |
| 120 | `idx_tournaments_series_id` | FK `series_id` a `tournament_series`, `ON DELETE SET NULL`. | **Mantener**. |

## Hallazgo funcional: expiración de puntos

El catálogo tiene un índice de expiración y la consulta sintética `is_active IS TRUE AND expires_at <= now()` lo aprovecha. Sin embargo, la auditoría live no encontró extensión `pg_cron`, tabla de jobs cron, función, trigger ni vista que ejecute el barrido. Tampoco se localizó una ruta de aplicación en el repositorio que lo haga. La política RLS pública sólo filtra `is_active = true`, sin excluir por fecha.

Esto deja dos posibilidades que no se deben confundir: (a) existe un job externo no visible en GitHub/Supabase, o (b) la expiración automática está incompleta y el índice es una preparación sin consumidor. No se borra el índice ni se altera la política sin resolver esa regla de negocio. El control queda explícitamente identificado, no oculto como un simple aviso unused_index.

## Resultado del lote

- 30/30 índices explicados.
- 29 se mantienen por FK, consultas compuestas o unicidad.
- 1 (`idx_tournaments_dates`) se reemplaza por el índice tenant-first en #190.
- `idx_points_expiry` queda con un hallazgo funcional asociado que requiere comprobar si hay un job externo; no se afirma que el proceso exista.
- No se aplicó DDL live.

