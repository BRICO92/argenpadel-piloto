-- Cover audited foreign keys in category workflows and gallery metadata.
-- Additive indexes only; safe to re-run.
CREATE INDEX IF NOT EXISTS idx_category_promotions_confirmed_by
  ON public.category_promotions (confirmed_by);
CREATE INDEX IF NOT EXISTS idx_category_promotions_from_category_id
  ON public.category_promotions (from_category_id);
CREATE INDEX IF NOT EXISTS idx_category_promotions_modality_id
  ON public.category_promotions (modality_id);
CREATE INDEX IF NOT EXISTS idx_category_promotions_to_category_id
  ON public.category_promotions (to_category_id);
CREATE INDEX IF NOT EXISTS idx_category_promotions_user_id
  ON public.category_promotions (user_id);
CREATE INDEX IF NOT EXISTS idx_category_thresholds_category_id
  ON public.category_thresholds (category_id);
CREATE INDEX IF NOT EXISTS idx_photo_album_items_photo_id
  ON public.photo_album_items (photo_id);
CREATE INDEX IF NOT EXISTS idx_photo_albums_cover_photo_id
  ON public.photo_albums (cover_photo_id);
