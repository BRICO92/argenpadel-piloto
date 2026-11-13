# Auditoría individual de índices — Lote 01 (índices 1–30)

Fecha del corte: 2026-11-13. Fuente: catálogo live de Supabase `public`, migraciones de la rama `fix/stage7-org-scope-foundation`, políticas RLS live y código de la aplicación inspeccionado.

## Criterios y limitaciones

- Los 30 índices del lote son válidos, ready y live en el catálogo consultado.
- Las tablas de este lote informan `reltuples = -1` y no tienen `last_analyze` ni `last_autoanalyze`; por eso `idx_scan = 0` no demuestra falta de uso.
- Se distinguió la cobertura de claves foráneas de los consumidores funcionales. Un índice FK puede ser útil para `ON DELETE CASCADE`, `SET NULL` o búsquedas/joins, aunque la interfaz no haga una consulta directa.
- Los EXPLAIN ejecutados con `enable_seqscan = off` comprueban elegibilidad del camino de índice; no son benchmarks ni prueban que el planner lo prefiera bajo carga real.
- No se identificó evidencia para rediseñar los índices FK individuales de este lote. No se crean índices compuestos especulativos.

## Disposición individual

| # | Índice | Función comprobada / razón | Decisión |
|---:|---|---|---|
| 1 | `idx_americano_rounds_session_id` | FK `session_id` a `tournament_sessions`, `ON DELETE SET NULL`. La política RLS de `americano_rounds` deriva organización por `americano_config_id`, no por `session_id`. | **Mantener** para mantenimiento de FK; no hay evidencia de consulta por sesión que justifique ampliarlo. |
| 2 | `idx_audit_logs_actor_id` | FK `actor_id` a `profiles`, `ON DELETE SET NULL`; conserva acceso eficiente al limpiar referencias del actor. | **Mantener**. No ampliar sin una consulta de auditoría por actor demostrada. |
| 3 | `idx_audit_org_created` | `(organization_id, created_at DESC)`: acceso por organización y cronología. EXPLAIN forzó el camino de índice y mostró `Index Scan` que satisface el orden sin Sort cuando se deshabilita Bitmap Scan. | **Mantener**; diseño tenant-first adecuado para historial de auditoría. |
| 4 | `idx_banner_clicks_banner_id` | FK a `banners`, `ON DELETE CASCADE`; permite localizar eventos al eliminar un banner y agruparlos por banner. | **Mantener**. |
| 5 | `idx_banner_clicks_club_id` | FK a `organizations`, `ON DELETE SET NULL`; localiza eventos de un club y facilita actualizar referencias al borrar organización. | **Mantener**. |
| 6 | `idx_banner_clicks_user_id` | FK a `profiles`, `ON DELETE SET NULL`; localiza eventos de un usuario para mantenimiento de referencias. | **Mantener**. |
| 7 | `idx_banner_impressions_banner_id` | FK a `banners`, `ON DELETE CASCADE`; localiza impresiones del banner. | **Mantener**. |
| 8 | `idx_banner_impressions_club_id` | FK a `organizations`, `ON DELETE SET NULL`; localiza impresiones por club y facilita mantenimiento de la referencia. | **Mantener**. |
| 9 | `idx_banner_impressions_user_id` | FK a `profiles`, `ON DELETE SET NULL`; facilita mantenimiento de la referencia del usuario. | **Mantener**. |
| 10 | `idx_banners_active` | `(status, starts_at, ends_at)`. La política RLS de lectura pública usa estado y ventana temporal; EXPLAIN anterior eligió este índice para esa forma de consulta. | **Mantener**; consumidor RLS identificado. No convertir a parcial con `now()`, que no es una condición inmutable válida para un índice parcial. |
| 11 | `idx_banners_ad_spot_id` | FK a `ad_spots`, `ON DELETE CASCADE`. | **Mantener**. |
| 12 | `idx_banners_organization_id` | FK a `organizations`, `ON DELETE CASCADE`; apoya mantenimiento por organización. | **Mantener**. No sustituir por índice compuesto sin query de gestión concreta. |
| 13 | `idx_banners_sponsor_id` | FK a `sponsors`, `ON DELETE CASCADE`. | **Mantener**. |
| 14 | `idx_banners_tournament_id` | FK a `tournaments`, `ON DELETE SET NULL`. | **Mantener**. |
| 15 | `cash_closings_date_idx` | Índice de fecha sin FK ni constraint. En `app/admin/finanzas/page.tsx`, el único acceso localizado inserta el cierre y devuelve esa fila; no hay consulta/listado por fecha. RLS permite gestión por organización, pero no existe historial consultado por la aplicación. EXPLAIN sintético lo usa para ordenar, pero no representa una consulta del producto. | **Retirar sin reemplazo** en migración #190: elimina costo de escritura y evita crear un índice tenant-first especulativo. Reconsiderar si se implementa historial real. |
| 16 | `idx_comment_votes_user_id` | FK `user_id` a `profiles`, `ON DELETE CASCADE`; RLS limita escrituras a `auth.uid()`, por lo que el campo también coincide con el ámbito de propiedad. | **Mantener**. |
| 17 | `idx_comments_author_id` | FK `author_id` a `profiles`; acelera mantenimiento de la relación del autor. | **Mantener**. |
| 18 | `idx_comments_match_status` | `(match_id, moderation_status)`: combina FK `match_id` (`ON DELETE CASCADE`) con filtro por estado. EXPLAIN eligió `Index Scan` usando ambas columnas. | **Mantener**; índice compuesto con uso demostrado. |
| 19 | `idx_comments_moderated_by` | FK `moderated_by` a `profiles`, `ON DELETE SET NULL`. | **Mantener**. |
| 20 | `idx_comments_organization_id` | FK `organization_id` a `organizations`, `ON DELETE CASCADE`; además, `comments` usa `private.can_moderate_org(organization_id)` en su política de escritura. | **Mantener**; no reemplaza la evaluación del predicado RLS, pero cubre la FK. |
| 21 | `idx_comments_tournament_id` | FK `tournament_id` a `tournaments`, `ON DELETE CASCADE`. | **Mantener**. |
| 22 | `idx_competition_notifications_match_id` | FK `match_id` a `matches`, `ON DELETE CASCADE`. | **Mantener**. |
| 23 | `idx_competition_notifications_organization_id` | FK `organization_id` a `organizations`, `ON DELETE CASCADE`. | **Mantener**. |
| 24 | `idx_competition_notifications_recipient` | `(recipient_id, read_at, created_at DESC)`, FK recipient con `ON DELETE CASCADE`; la política RLS `notifications_self` filtra por `recipient_id = auth.uid()`. EXPLAIN utiliza el índice para recipient y unread; el plan observado aún agrega Sort para `created_at`. | **Mantener** por FK y RLS. No duplicar ni reordenar sin consulta de feed real y volumen representativo; investigar Sort en el lote de notificaciones si aparece una lectura de producto. |
| 25 | `idx_competition_notifications_tournament_id` | FK `tournament_id` a `tournaments`, `ON DELETE CASCADE`. | **Mantener**. |
| 26 | `idx_elo_history_elo_rating_id` | FK `elo_rating_id` a `elo_ratings`, `ON DELETE CASCADE`. | **Mantener**. |
| 27 | `idx_elo_history_modality_id` | FK `modality_id` a `competition_modalities`. | **Mantener**. |
| 28 | `idx_elo_history_player_date` | `(user_id, modality_id, calculated_at DESC)`; cubre FK `user_id` por prefijo y búsqueda histórica por jugador/modalidad con orden cronológico. EXPLAIN mostró `Index Scan` con ambas condiciones. | **Mantener**; diseño compuesto útil. |
| 29 | `idx_elo_ratings_current_category_id` | FK `current_category_id` a `competition_categories`. | **Mantener**. |
| 30 | `idx_elo_ratings_last_calculated_match_id` | FK `last_calculated_match_id` a `matches`. | **Mantener**. |

## Mejora programada en la migración #190

Se quitó la creación de `cash_closings_organization_date_idx`. La migración sigue eliminando `cash_closings_date_idx`, pero no instala un reemplazo sin consumidor. El test de la migración ahora exige que no se cree el índice especulativo y conserva la comprobación de que el índice global anterior se elimina.

El cambio está en la rama `fix/stage7-org-scope-foundation`, commit `78a87e531c66738426ffae77e76995ad5c6b5a75` (migración) y `46ec0d4930c17aeea99e409f94890c63e526fad9` (test). Sigue pendiente de CI y de la secuencia de migraciones autorizada; no se aplicó a Supabase.

## Resultado del lote

- 30/30 índices explicados individualmente.
- 29 se mantienen por FK, RLS o consulta compuesta comprobada.
- 1 se retira sin reemplazo por ausencia de consumidor actual y de obligación FK/constraint.
- No se encontraron índices inválidos ni evidencia suficiente para combinar los índices FK restantes.
- No se midió rendimiento real bajo carga; las tablas consultadas no tienen estadísticas ANALYZE representativas.

