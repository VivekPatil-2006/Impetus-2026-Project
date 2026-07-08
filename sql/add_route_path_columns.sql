ALTER TABLE public.routes
  ADD COLUMN IF NOT EXISTS total_distance integer,
  ADD COLUMN IF NOT EXISTS overview_polyline text,
  ADD COLUMN IF NOT EXISTS path_coordinates jsonb;
