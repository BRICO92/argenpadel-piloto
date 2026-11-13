# Auditoría individual de índices — Lote 08 (constraint-backed 73–96)

Fecha del corte: 2026-11-13. Todos los índices de este lote respaldan PRIMARY KEY o UNIQUE. Se contrastaron las reglas con funciones de generación de sesiones y PadelIQ.

## Disposición individual

| # | Tabla / índice | Regla que garantiza | Referencias / decisión |
|---:|---|---|---|
| 73 | `subscription_plans.subscription_plans_name_key` | `UNIQUE (name)`: los nombres de planes de suscripción no se duplican. | **Mantener**; catálogo global de planes. |
| 74 | `subscription_plans.subscription_plans_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por `subscriptions.plan_id`. |
| 75 | `subscriptions.subscriptions_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por `invoices.subscription_id` con `ON DELETE SET NULL`. |
| 76 | `team_members.team_members_pkey` | `PRIMARY KEY (team_id, player_id)`: un jugador no se duplica dentro del mismo equipo. | **Mantener**; clave compuesta de la relación. |
| 77 | `teams.teams_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por partidos, jugadores, equipos y puntos en vivo. |
| 78 | `tournament_categories.tournament_categories_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por Americano, liga, inscripciones, equipos, puntos y rondas. |
| 79 | `tournament_categories.tournament_categories_tournament_id_modality_id_category_id_key` | `UNIQUE (tournament_id, modality_id, category_id)`: no se repite la misma categoría/modalidad dentro del torneo. | **Mantener**; regla de aislamiento funcional de categorías. |
| 80 | `tournament_opponent_history.tournament_opponent_history_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 81 | `tournament_opponent_history.tournament_opponent_history_tournament_id_player_a_id_playe_key` | `UNIQUE (tournament_id, player_a_id, player_b_id)`: una fila por pareja de rivales normalizada dentro del torneo. | **Mantener**; la función `padeliq_opponent_repeat_penalty` busca por esa combinación exacta. |
| 82 | `tournament_pair_history.tournament_pair_history_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 83 | `tournament_pair_history.tournament_pair_history_tournament_id_player_a_id_player_b__key` | `UNIQUE (tournament_id, player_a_id, player_b_id)`: una fila por pareja de compañeros dentro del torneo. | **Mantener**; la función `padeliq_partner_repeat_penalty` consulta esa combinación. |
| 84 | `tournament_points.tournament_points_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 85 | `tournament_points.tournament_points_user_id_tournament_id_tournament_category_key` | `UNIQUE (user_id, tournament_id, tournament_category_id)`: evita duplicar la asignación de puntos por jugador/torneo/categoría cuando la categoría no es NULL. | **Mantener provisionalmente**, pero revisar la semántica de `tournament_category_id NULL`: PostgreSQL permite múltiples filas con NULL en una UNIQUE ordinaria. No se encontró consumidor de aplicación para este módulo; no cambiar la regla sin confirmar si las filas sin categoría deben ser únicas por jugador/torneo. |
| 86 | `tournament_rounds.tournament_rounds_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por `matches.tournament_round_id`. |
| 87 | `tournament_seeds.tournament_seeds_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 88 | `tournament_seeds.tournament_seeds_tournament_id_player_id_key` | `UNIQUE (tournament_id, player_id)`: un jugador no puede recibir dos seeds en el mismo torneo. | **Mantener**; regla de integridad del cuadro. |
| 89 | `tournament_seeds.tournament_seeds_tournament_id_seed_number_key` | `UNIQUE (tournament_id, seed_number)`: un número de seed no puede repetirse dentro del torneo. | **Mantener**; protege la asignación determinista del cuadro. |
| 90 | `tournament_series.tournament_series_organization_id_slug_key` | `UNIQUE (organization_id, slug)`: slug de serie único por organización. | **Mantener**; unicidad tenant-aware. |
| 91 | `tournament_series.tournament_series_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por `tournaments.series_id` con `ON DELETE SET NULL`. |
| 92 | `tournament_sessions.tournament_sessions_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por partidos y rondas Americano. |
| 93 | `tournament_sessions.tournament_sessions_tournament_id_session_number_key` | `UNIQUE (tournament_id, session_number)`: no se repite el número de sesión dentro del torneo. | **Mantener**; regla de calendario. |
| 94 | `tournament_sessions.tournament_sessions_tournament_id_week_number_key` | `UNIQUE (tournament_id, week_number)`: no se repite la semana dentro del torneo. | **Mantener**; `generate_tournament_sessions` usa esta clave en `ON CONFLICT (tournament_id, week_number) DO NOTHING`, haciendo idempotente la generación. |
| 95 | `tournaments.tournaments_organization_id_slug_key` | `UNIQUE (organization_id, slug)`: slug de torneo único por organización. | **Mantener**; aislamiento de nombres públicos entre tenants. |
| 96 | `tournaments.tournaments_pkey` | `PRIMARY KEY (id)`. | **Mantener de forma crítica**; es la clave referenciada por categorías, sesiones, puntos, seeds, fotos, historial, series y muchas otras relaciones. |

## Hallazgo de integridad pendiente

La UNIQUE de `tournament_points` no considera iguales dos valores NULL. Como `tournament_category_id` admite NULL, el índice no impide varias filas con el mismo `user_id` y `tournament_id` cuando la categoría falta. Esto puede ser correcto si se permiten varios premios globales sin categoría, o un hueco si debe existir un único total general. No se modifica sin confirmar esa regla; el repositorio y la base live no muestran un consumidor activo que permita deducirlo.

## Resultado del lote

- 24/24 índices explicados.
- 24 se mantienen como reglas de integridad.
- 2 puntos de atención semánticos documentados: unicidad con categoría NULL en puntos y el ciclo de expiración de puntos identificado en el lote 04.
- No se aplicó DDL live.

