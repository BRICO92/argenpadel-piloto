-- Cover analytics foreign keys for banner click/impression workflows.
-- Additive and repeat-safe: no data, permission, RLS or function changes.
CREATE INDEX IF NOT EXISTS idx_banner_clicks_banner_id ON public.banner_clicks (banner_id);
CREATE INDEX IF NOT EXISTS idx_banner_clicks_club_id ON public.banner_clicks (club_id);
CREATE INDEX IF NOT EXISTS idx_banner_clicks_user_id ON public.banner_clicks (user_id);
CREATE INDEX IF NOT EXISTS idx_banner_impressions_banner_id ON public.banner_impressions (banner_id);
CREATE INDEX IF NOT EXISTS idx_banner_impressions_club_id ON public.banner_impressions (club_id);
CREATE INDEX IF NOT EXISTS idx_banner_impressions_user_id ON public.banner_impressions (user_id);
CREATE INDEX IF NOT EXISTS idx_banners_ad_spot_id ON public.banners (ad_spot_id);
CREATE INDEX IF NOT EXISTS idx_banners_sponsor_id ON public.banners (sponsor_id);
