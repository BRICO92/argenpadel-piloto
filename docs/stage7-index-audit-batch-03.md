# Auditoría individual de índices — Lote 03 (índices 61–90)

Fecha del corte: 2026-11-13. Fuente: catálogo live, políticas RLS, funciones privadas de autorización, triggers y EXPLAIN de consultas representativas.

## Disposición individual

| # | Índice | Función comprobada / evidencia | Decisión |
|---:|---|---|---|
| 61 | `idx_match_reschedules_match_id` | FK `match_id` a `matches`, `ON DELETE CASCADE`; las políticas de reprogramación consultan el partido para resolver organización y participación. | **Mantener**. |
| 62 | `idx_match_reschedules_requested_by` | FK `requested_by` a `profiles`, `ON DELETE SET NULL`; la política RLS deja leer al solicitante sus propias reprogramaciones. | **Mantener**. |
| 63 | `idx_matches_court_time` | `(court_id, scheduled_at)`, FK `court_id` a `courts`; EXPLAIN mostró `Index Scan` para cancha + horario futuro y orden temporal. | **Mantener**; coincide con la agenda manual por cancha. |
| 64 | `idx_matches_finalized_by` | FK `finalized_by` a `profiles`, `ON DELETE SET NULL`; conserva integridad de la autoría del cierre. | **Mantener**. |
| 65 | `idx_matches_rescheduled_from` | FK autorreferencial `rescheduled_from` a `matches`, `ON DELETE SET NULL`. | **Mantener**. |
| 66 | `idx_matches_round` | FK `tournament_round_id` a `tournament_rounds`, `ON DELETE CASCADE`; permite localizar partidos de una ronda y mantener cascadas. | **Mantener**. |
| 67 | `idx_matches_session` | FK `session_id` a `tournament_sessions`, `ON DELETE SET NULL`. | **Mantener**. |
| 68 | `idx_matches_status_time` | `(status, scheduled_at)`. La consulta de partidos programados por estado y orden temporal utiliza `Index Scan` según EXPLAIN; RLS pública también resuelve el partido mediante `private.match_org_id(id)`. | **Mantener**; consulta funcional comprobada. |
| 69 | `idx_matches_team_a_id` | FK `team_a_id` a `teams`. | **Mantener**. |
| 70 | `idx_matches_team_b_id` | FK `team_b_id` a `teams`. | **Mantener**. |
| 71 | `idx_matches_winner_team_id` | FK `winner_team_id` a `teams`; permite localizar ganadores y mantener la referencia. | **Mantener**. |
| 72 | `idx_moderation_actions_moderation_id` | FK `moderation_id` a `moderation_queue`, `ON DELETE CASCADE`; además la política RLS de acciones hace `EXISTS` contra la cola por ese ID. | **Mantener**; soporta FK y autorización. |
| 73 | `idx_moderation_actions_moderator_id` | FK `moderator_id` a `profiles`. | **Mantener**. |
| 74 | `idx_moderation_queue_assigned_to` | FK `assigned_to` a `profiles`, `ON DELETE SET NULL`; mantiene la asignación al moderador. | **Mantener**. |
| 75 | `idx_moderation_queue_organization_id` | FK `organization_id` a `organizations`, `ON DELETE CASCADE`; RLS usa `private.can_moderate_org(organization_id)`. | **Mantener**. |
| 76 | `idx_org_members_user` | FK `user_id` a `profiles`, `ON DELETE CASCADE`. `private.is_superadmin()` consulta `organization_members` por `user_id` y `role`; EXPLAIN usa este índice y aplica `role='superadmin'` como filtro. | **Reemplazar** por `(user_id, role)`: conserva el prefijo FK y convierte el filtro de rol en clave del índice. La consulta `has_org_role/is_org_member` por organización+usuario sigue cubierta por el índice único `(organization_id,user_id)`. Migración nueva `20261113010000_optimize_org_members_user_role_index.sql`. |
| 77 | `idx_photo_album_items_photo_id` | FK `photo_id` a `photos`, `ON DELETE CASCADE`; permite localizar elementos de álbum al borrar fotos. | **Mantener**. |
| 78 | `idx_photo_albums_cover_photo_id` | FK `cover_photo_id` a `photos`, `ON DELETE SET NULL`. | **Mantener**. |
| 79 | `idx_photo_albums_organization_id` | FK `organization_id` a `organizations`, `ON DELETE CASCADE`. | **Mantener**. |
| 80 | `idx_photo_albums_tournament_id` | FK `tournament_id` a `tournaments`, `ON DELETE CASCADE`. | **Mantener**. |
| 81 | `idx_photos_match_id` | FK `match_id` a `matches`, `ON DELETE SET NULL`. | **Mantener**. |
| 82 | `idx_photos_organization_id` | FK `organization_id` a `organizations`, `ON DELETE CASCADE`; `photos_moderate` aplica `private.can_moderate_org(organization_id)`. | **Mantener**. |
| 83 | `idx_photos_tournament` | FK `tournament_id` a `tournaments`, `ON DELETE CASCADE`. | **Mantener**. |
| 84 | `idx_photos_uploader_id` | FK `uploader_id` a `profiles`, `ON DELETE SET NULL`. | **Mantener**. |
| 85 | `idx_player_availability_organization_id` | FK `organization_id` a `organizations`, `ON DELETE CASCADE`. | **Mantener**. |
| 86 | `idx_player_availability_player` | `(player_id, weekday)`, FK player `ON DELETE CASCADE`; RLS `availability_self` filtra por `player_id = auth.uid()`, y el segundo campo permite filtrar día de semana. | **Mantener**; coincide con el acceso propio por jugador/día. |
| 87 | `idx_player_category_history_category_id` | FK `category_id` a `competition_categories`. | **Mantener**. |
| 88 | `idx_player_category_history_modality_id` | FK `modality_id` a `competition_modalities`. | **Mantener**. |
| 89 | `idx_player_category_history_previous_category_id` | FK `previous_category_id` a `competition_categories`. | **Mantener**. |
| 90 | `idx_player_category_history_user_id` | FK `user_id` a `profiles`, `ON DELETE CASCADE`; habilita localizar el historial por jugador. | **Mantener**. |

## Mejora programada

El índice de membresías se reemplaza por `organization_members_user_role_idx (user_id, role)`. La evidencia live muestra que `private.is_superadmin()` filtra por ambas columnas, mientras el índice anterior sólo restringe por `user_id` y deja `role` como filtro de heap. El nuevo índice conserva `user_id` como primer campo y por lo tanto no pierde cobertura FK. El índice único `(organization_id, user_id)` sigue atendiendo las búsquedas de membresía por organización/usuario.

La migración y su prueba estática se agregaron a la rama `fix/stage7-org-scope-foundation`; siguen pendientes de CI y de aplicación autorizada. El EXPLAIN posterior a la migración deberá confirmar que el planner usa ambas columnas como `Index Cond`.

## Observaciones

- `idx_matches_court_time` y `idx_matches_status_time` no son duplicados: el primero resuelve agenda por cancha y horario; el segundo, listados por estado y horario. Sus prefijos representan filtros diferentes.
- `idx_moderation_actions_moderation_id` está directamente alineado con el `EXISTS` de la política RLS, no sólo con la FK.
- `idx_player_availability_player` está alineado con la política de acceso propio y con el filtro por día.
- Los planes EXPLAIN se probaron con datos/estadísticas limitados. No son mediciones de latencia bajo carga.

## Resultado del lote

- 30/30 índices explicados.
- 29 se mantienen.
- 1 se reemplaza por un compuesto con mejor alineación con la consulta de superadmin, preservando cobertura de FK.
- No se aplicó DDL live.

