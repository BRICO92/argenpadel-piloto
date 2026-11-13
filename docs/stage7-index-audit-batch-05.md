# Auditoría individual de índices — Lote 05 (constraint-backed 1–24)

Fecha del corte: 2026-11-13. Estos índices respaldan PRIMARY KEY o UNIQUE. No se consideran candidatos de limpieza por `idx_scan=0`: son reglas de integridad que PostgreSQL debe aplicar en cada INSERT/UPDATE y, en varios casos, claves referenciadas por otras tablas.

## Disposición individual

| # | Tabla / índice | Regla que garantiza | Referencias / decisión |
|---:|---|---|---|
| 1 | `ad_spots.ad_spots_organization_id_code_key` | `UNIQUE (organization_id, code)`: el código de espacio publicitario no se repite dentro de una organización. | **Mantener**; unicidad tenant-aware. |
| 2 | `ad_spots.ad_spots_pkey` | `PRIMARY KEY (id)`. | **Mantener**; además es la clave referenciada por `banners.ad_spot_id` con `ON DELETE CASCADE`. |
| 3 | `ai_match_reports.ai_match_reports_match_id_key` | `UNIQUE (match_id)`: como máximo un informe IA por partido. | **Mantener**; regla funcional uno-a-uno. |
| 4 | `ai_match_reports.ai_match_reports_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 5 | `americano_configs.americano_configs_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por `americano_rounds.americano_config_id` con `ON DELETE CASCADE`. |
| 6 | `americano_configs.americano_configs_tournament_category_id_key` | `UNIQUE (tournament_category_id)`: una sola configuración Americano por categoría del torneo. | **Mantener**; regla de negocio. |
| 7 | `americano_rounds.americano_rounds_americano_config_id_round_number_key` | `UNIQUE (americano_config_id, round_number)`: no puede repetirse el número de ronda dentro de la configuración. | **Mantener**; regla de negocio. |
| 8 | `americano_rounds.americano_rounds_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 9 | `app_shared_state.app_shared_state_pkey` | En live actual: `PRIMARY KEY (state_key)`, evita claves de estado duplicadas. | **Reemplazar** en #190 por `PRIMARY KEY (organization_id, state_key)` para que la unicidad sea por organización y no global. No aplicar hasta completar la migración tenant-scope y el backfill verificado. |
| 10 | `audit_logs.audit_logs_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 11 | `banner_clicks.banner_clicks_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 12 | `banner_impressions.banner_impressions_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 13 | `banners.banners_pkey` | `PRIMARY KEY (id)`. | **Mantener**; clave referenciada por clicks e impresiones con `ON DELETE CASCADE`. |
| 14 | `cash_closings.cash_closings_pkey` | `PRIMARY KEY (id)`. | **Mantener**; el índice de fecha no reemplazaba esta identidad y su retiro no afecta la PK. |
| 15 | `club_financial_config.club_financial_config_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 16 | `club_financial_config.club_financial_config_singleton_key_key` | En live actual: `UNIQUE (singleton_key)`, impide más de una configuración global por clave. | **Reemplazar** en #190 por `UNIQUE (organization_id, singleton_key)`, para permitir la misma clave en organizaciones distintas sin colisión. |
| 17 | `comment_votes.comment_votes_comment_id_user_id_key` | `UNIQUE (comment_id, user_id)`: un usuario no puede votar dos veces el mismo comentario. | **Mantener**; regla de integridad social. |
| 18 | `comment_votes.comment_votes_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 19 | `comments.comments_pkey` | `PRIMARY KEY (id)`. | **Mantener**; clave referenciada por `comment_votes.comment_id` con `ON DELETE CASCADE`. |
| 20 | `competition_categories.competition_categories_modality_id_code_key` | `UNIQUE (modality_id, code)`: un código de categoría no se repite dentro de una modalidad. | **Mantener**; evita colisiones de categoría por modalidad. |
| 21 | `competition_categories.competition_categories_pkey` | `PRIMARY KEY (id)`. | **Mantener**; clave referenciada por ratings, historial de categoría y categorías de torneo. |
| 22 | `competition_modalities.competition_modalities_code_key` | `UNIQUE (code)`: los códigos de modalidad son globalmente únicos. | **Mantener**; catálogo de modalidades. |
| 23 | `competition_modalities.competition_modalities_pkey` | `PRIMARY KEY (id)`. | **Mantener**; clave referenciada por categorías, Elo, historial y rankings. |
| 24 | `competition_notifications.competition_notifications_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |

## Decisiones de tenant-scope ya preparadas

- `app_shared_state_pkey`: cambia de `(state_key)` a `(organization_id, state_key)` junto con el nuevo `NOT NULL organization_id`. Es necesario para que la misma clave de estado pueda existir en organizaciones diferentes sin mezclar datos.
- `club_financial_config_singleton_key_key`: cambia de `(singleton_key)` a `(organization_id, singleton_key)`. Es necesario para que cada organización tenga su propia configuración singleton.

Ambos cambios están en PR #190 y requieren el preflight que aborta ante filas legacy sin organización verificada. No se ejecutó DDL live.

## Resultado del lote

- 24/24 índices constraint-backed explicados.
- 22 se mantienen como están.
- 2 se reemplazan por claves únicas tenant-aware en la migración #190.
- Cero eliminaciones de PK/UNIQUE sin reemplazo.

