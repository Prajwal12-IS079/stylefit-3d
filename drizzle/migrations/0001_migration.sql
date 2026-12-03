ALTER TABLE public.wardrobe_items ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.wardrobe_items ALTER COLUMN user_id DROP DEFAULT;
ALTER TABLE public.wardrobe_items ADD COLUMN owner_key text;
CREATE INDEX wardrobe_items_owner_created ON public.wardrobe_items (owner_key, created_at DESC);