# Auditoría individual de índices — Lote 07 (constraint-backed 49–72)

Fecha del corte: 2026-11-13. Todos los índices de este lote respaldan PRIMARY KEY o UNIQUE. Se revisó también qué claves foráneas dependen de las PK principales.

## Disposición individual

| # | Tabla / índice | Regla que garantiza | Referencias / decisión |
|---:|---|---|---|
| 49 | `match_replacement_requests.match_replacement_requests_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 50 | `match_reschedules.match_reschedules_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 51 | `match_sets.match_sets_match_id_set_number_key` | `UNIQUE (match_id, set_number)`: un set por número en cada partido. | **Mantener**; evita sets duplicados y cubre búsquedas por partido/número. |
| 52 | `match_sets.match_sets_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 53 | `matches.matches_pkey` | `PRIMARY KEY (id)`. | **Mantener de forma crítica**; es la clave referenciada por comentarios, notificaciones, Elo, participantes, puntos, estadísticas, ratings, reemplazos, reprogramaciones, sets, fotos y otros registros. |
| 54 | `moderation_actions.moderation_actions_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 55 | `moderation_queue.moderation_queue_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por `moderation_actions.moderation_id` con `ON DELETE CASCADE`. |
| 56 | `organization_members.organization_members_organization_id_user_id_key` | `UNIQUE (organization_id, user_id)`: un usuario sólo puede tener una membresía por organización. | **Mantener de forma crítica**; es el camino de búsqueda para `private.has_org_role()` y `private.is_org_member()`. |
| 57 | `organization_members.organization_members_pkey` | `PRIMARY KEY (id)`. | **Mantener**; identidad de cada membresía. |
| 58 | `organizations.organizations_pkey` | `PRIMARY KEY (id)`. | **Mantener de forma crítica**; clave referenciada por todas las tablas tenant-scoped y las políticas RLS. |
| 59 | `organizations.organizations_slug_key` | `UNIQUE (slug)`: el identificador legible de una organización no se duplica. | **Mantener**; evita colisiones de rutas/identificación pública. |
| 60 | `photo_album_items.photo_album_items_pkey` | `PRIMARY KEY (album_id, photo_id)`: una foto no puede repetirse dentro del mismo álbum. | **Mantener**; clave compuesta de relación. |
| 61 | `photo_albums.photo_albums_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por `photo_album_items.album_id`. |
| 62 | `photos.photos_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por elementos de álbum y portada de álbum. |
| 63 | `player_availability.player_availability_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 64 | `player_category_history.player_category_history_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 65 | `player_modalities.player_modalities_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 66 | `player_modalities.player_modalities_user_id_modality_id_key` | `UNIQUE (user_id, modality_id)`: una relación jugador/modalidad por combinación. | **Mantener**; evita duplicar asignaciones de modalidad. |
| 67 | `profiles.profiles_pkey` | `PRIMARY KEY (id)`. | **Mantener de forma crítica**; es la clave referenciada por la mayoría de las relaciones de usuario/jugador. En las estadísticas observadas fue uno de los pocos índices con scans. |
| 68 | `profiles.profiles_qr_token_key` | `UNIQUE (qr_token)`: no puede haber dos perfiles con el mismo token QR. | **Mantener**; integridad de identificación QR. |
| 69 | `ranking_snapshots.ranking_snapshots_pkey` | `PRIMARY KEY (id)`. | **Mantener**. |
| 70 | `ranking_snapshots.ranking_snapshots_user_id_modality_id_snapshot_date_key` | `UNIQUE (user_id, modality_id, snapshot_date)`: un snapshot por jugador, modalidad y fecha. | **Mantener**; evita duplicados históricos y permite upserts por la clave natural. |
| 71 | `registrations.registrations_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por `teams.registration_id` con `ON DELETE SET NULL`. |
| 72 | `sponsors.sponsors_pkey` | `PRIMARY KEY (id)`. | **Mantener**; referenciada por `banners.sponsor_id` con `ON DELETE CASCADE`. |

## Resultado del lote

- 24/24 índices explicados.
- 24 se mantienen; todos sostienen identidad, unicidad o relaciones esenciales.
- `matches`, `organizations` y `profiles` son claves centrales de alto impacto: sus PK respaldan numerosas FKs y no son candidatas de limpieza.
- No se detectó una duplicidad de constraint que permita retirar una regla sin cambiar la semántica.

