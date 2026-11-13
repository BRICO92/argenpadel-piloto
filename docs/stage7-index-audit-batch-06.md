# Auditoría individual de índices — Lote 06 (constraint-backed 25–48)

Fecha del corte: 2026-11-13. Todos los índices de este lote respaldan PRIMARY KEY o UNIQUE; se conservan salvo que se demuestre que la regla de negocio está equivocada. No se retiran por cero scans.

## Disposición individual

| # | Tabla / índice | Regla que garantiza | Referencias / decisión |
|---:|---|---|---|
| 25 | `courts.courts_organization_id_name_key` | `UNIQUE (organization_id, name)`: una cancha no puede repetir nombre dentro de una organización. | **Mantener**; unicidad tenant-aware. |
| 26 | `courts.courts_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por `matches.court_id`. |
| 27 | `elo_history.elo_history_match_id_user_id_key` | `UNIQUE (match_id, user_id)`: una fila histórica por jugador/partido. | **Mantener**; evita duplicar puntos de rating por partido. |
| 28 | `elo_history.elo_history_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 29 | `elo_ratings.elo_ratings_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por `elo_history.elo_rating_id` con `ON DELETE CASCADE`. |
| 30 | `elo_ratings.elo_ratings_user_id_modality_id_key` | `UNIQUE (user_id, modality_id)`: una calificación actual por jugador/modalidad. | **Mantener**; `apply_padeliq_result` busca por estas dos columnas. |
| 31 | `financial_transactions.financial_transactions_pkey` | `PRIMARY KEY (id)`. | **Mantener**; la migración tenant-first cambia índices de acceso, no la identidad de la transacción. |
| 32 | `fixture_generations.fixture_generations_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por `fixture_violations.fixture_generation_id` con `ON DELETE CASCADE`. |
| 33 | `fixture_violations.fixture_violations_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 34 | `gallery_photos.gallery_photos_pkey` | `PRIMARY KEY (id)`. | **Mantener**; identidad de la foto. |
| 35 | `gallery_photos.gallery_photos_storage_path_key` | `UNIQUE (storage_path)`: un objeto de almacenamiento no puede asociarse a más de un registro. | **Mantener**; evita colisiones y referencias ambiguas en Storage. |
| 36 | `invoices.invoices_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 37 | `league_configs.league_configs_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 38 | `league_configs.league_configs_tournament_category_id_key` | `UNIQUE (tournament_category_id)`: una configuración de liga por categoría de torneo. | **Mantener**; regla de negocio. |
| 39 | `match_live_points.match_live_points_match_id_key` | `UNIQUE (match_id)`: un registro de estado de puntos en vivo por partido. | **Mantener**; evita múltiples estados actuales para el mismo partido. |
| 40 | `match_live_points.match_live_points_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 41 | `match_participants.match_participants_match_id_player_id_key` | `UNIQUE (match_id, player_id)`: el mismo jugador no puede duplicarse en un partido. | **Mantener**; también cubre FK `match_id` por prefijo. |
| 42 | `match_participants.match_participants_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 43 | `match_player_stats.match_player_stats_match_id_player_id_key` | `UNIQUE (match_id, player_id)`: una fila estadística por jugador/partido. | **Mantener**; evita duplicados y respalda upserts por esa clave. |
| 44 | `match_player_stats.match_player_stats_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 45 | `match_players.match_players_pkey` | `PRIMARY KEY (match_id, player_id)`: un jugador por partido en la tabla de jugadores. | **Mantener**; RLS de reemplazos/reprogramaciones consulta esta relación por partido y jugador. |
| 46 | `match_point_events.match_point_events_pkey` | `PRIMARY KEY (id)`. | **Mantener**; identidad individual de cada punto. |
| 47 | `match_rating_results.match_rating_results_match_id_player_id_key` | `UNIQUE (match_id, player_id)`: un resultado Elo por jugador/partido. | **Mantener**; `apply_padeliq_result` usa `ON CONFLICT (match_id, player_id) DO UPDATE`, por lo que esta unicidad es necesaria para la idempotencia. |
| 48 | `match_rating_results.match_rating_results_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |

## Resultado del lote

- 24/24 índices explicados.
- 24 se mantienen: todos protegen identidad, unicidad de negocio o claves de upsert.
- No se encontró duplicidad que permita retirar una constraint sin cambiar la semántica.
- El índice `uq_match_side_slot` del lote 02 sigue siendo distinto: es una unicidad parcial por slot activo, no sustituye la unicidad global `(match_id, player_id)`.

