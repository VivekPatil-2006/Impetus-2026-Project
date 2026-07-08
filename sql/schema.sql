-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.citizens (
  id uuid NOT NULL,
  full_name text NOT NULL,
  email text UNIQUE,
  phone text UNIQUE,
  address text,
  latitude numeric,
  longitude numeric,
  age integer,
  gender text,
  green_coins integer DEFAULT 0,
  created_at timestamp without time zone DEFAULT now(),
  password text NOT NULL,
  CONSTRAINT citizens_pkey PRIMARY KEY (id)
);
CREATE TABLE public.collection_spots (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text,
  address text,
  latitude numeric,
  longitude numeric,
  area text,
  status text DEFAULT 'active'::text CHECK (status = ANY (ARRAY['active'::text, 'inactive'::text, 'maintenance'::text])),
  created_by uuid,
  created_at timestamp without time zone DEFAULT now(),
  CONSTRAINT collection_spots_pkey PRIMARY KEY (id),
  CONSTRAINT collection_spots_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.ulb_operators(id)
);
CREATE TABLE public.events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text,
  description text,
  location text,
  start_date timestamp without time zone,
  end_date timestamp without time zone,
  created_by uuid,
  status text DEFAULT 'upcoming'::text CHECK (status = ANY (ARRAY['upcoming'::text, 'ongoing'::text, 'completed'::text, 'cancelled'::text])),
  created_at timestamp without time zone DEFAULT now(),
  CONSTRAINT events_pkey PRIMARY KEY (id),
  CONSTRAINT events_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.ulb_operators(id)
);
CREATE TABLE public.green_champions (
  id uuid NOT NULL,
  full_name text,
  email text UNIQUE,
  phone text,
  age integer,
  points integer DEFAULT 0,
  zone text,
  created_at timestamp without time zone DEFAULT now(),
  password text NOT NULL,
  latitude numeric,
  longitude numeric,
  CONSTRAINT green_champions_pkey PRIMARY KEY (id)
);
CREATE TABLE public.inventory_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text,
  description text,
  stock integer,
  image_url text,
  created_at timestamp without time zone DEFAULT now(),
  CONSTRAINT inventory_items_pkey PRIMARY KEY (id)
);
CREATE TABLE public.marketplace_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  seller_id uuid,
  title text,
  description text,
  category text,
  price numeric,
  quantity integer DEFAULT 1,
  image_url text,
  status text DEFAULT 'available'::text CHECK (status = ANY (ARRAY['available'::text, 'sold'::text, 'inactive'::text])),
  latitude numeric,
  longitude numeric,
  created_at timestamp without time zone DEFAULT now(),
  CONSTRAINT marketplace_items_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_items_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.citizens(id)
);
CREATE TABLE public.route_assignments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  route_id uuid,
  worker_id uuid,
  assigned_at timestamp without time zone DEFAULT now(),
  status text DEFAULT 'assigned'::text CHECK (status = ANY (ARRAY['assigned'::text, 'active'::text, 'completed'::text])),
  CONSTRAINT route_assignments_pkey PRIMARY KEY (id),
  CONSTRAINT route_assignments_route_id_fkey FOREIGN KEY (route_id) REFERENCES public.routes(id),
  CONSTRAINT route_assignments_worker_id_fkey FOREIGN KEY (worker_id) REFERENCES public.workers(id)
);
CREATE TABLE public.route_collection_spots (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL,
  collection_spot_id uuid NOT NULL,
  sequence integer,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT route_collection_spots_pkey PRIMARY KEY (id),
  CONSTRAINT route_collection_spots_route_id_fkey FOREIGN KEY (route_id) REFERENCES public.routes(id),
  CONSTRAINT route_collection_spots_collection_spot_id_fkey FOREIGN KEY (collection_spot_id) REFERENCES public.collection_spots(id)
);
CREATE TABLE public.route_reports (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  route_id uuid,
  report_id uuid,
  CONSTRAINT route_reports_pkey PRIMARY KEY (id),
  CONSTRAINT route_reports_route_id_fkey FOREIGN KEY (route_id) REFERENCES public.routes(id),
  CONSTRAINT route_reports_report_id_fkey FOREIGN KEY (report_id) REFERENCES public.waste_reports(id)
);
CREATE TABLE public.routes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  route_name text,
  start_location text,
  end_location text,
  total_distance integer,
  total_duration integer,
  overview_polyline text,
  path_coordinates jsonb,
  frequency text,
  scheduled_time time without time zone,
  status text DEFAULT 'planned'::text CHECK (status = ANY (ARRAY['planned'::text, 'assigned'::text, 'in_progress'::text, 'completed'::text])),
  created_by uuid,
  created_at timestamp without time zone DEFAULT now(),
  CONSTRAINT routes_pkey PRIMARY KEY (id),
  CONSTRAINT routes_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.ulb_operators(id)
);
CREATE TABLE public.training_courses (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text,
  description text,
  video_url text,
  created_at timestamp without time zone DEFAULT now(),
  CONSTRAINT training_courses_pkey PRIMARY KEY (id)
);
CREATE TABLE public.ulb_operators (
  id uuid NOT NULL,
  full_name text,
  email text NOT NULL UNIQUE,
  phone text,
  city text,
  department text,
  created_at timestamp without time zone DEFAULT now(),
  password text NOT NULL,
  CONSTRAINT ulb_operators_pkey PRIMARY KEY (id)
);
CREATE TABLE public.violations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  report_id uuid,
  violation_type text,
  description text,
  fine_amount numeric,
  status text DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'issued'::text, 'paid'::text])),
  created_at timestamp without time zone DEFAULT now(),
  CONSTRAINT violations_pkey PRIMARY KEY (id),
  CONSTRAINT violations_report_id_fkey FOREIGN KEY (report_id) REFERENCES public.waste_reports(id)
);
CREATE TABLE public.waste_reports (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  citizen_id uuid,
  verified_by uuid,
  category text,
  description text,
  image_url text,
  latitude numeric,
  longitude numeric,
  address text,
  status text DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'assigned'::text, 'in_progress'::text, 'completed'::text, 'verified'::text, 'rejected'::text])),
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  CONSTRAINT waste_reports_pkey PRIMARY KEY (id),
  CONSTRAINT waste_reports_citizen_id_fkey FOREIGN KEY (citizen_id) REFERENCES public.citizens(id),
  CONSTRAINT waste_reports_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES public.green_champions(id)
);
CREATE TABLE public.workers (
  id uuid NOT NULL,
  full_name text NOT NULL,
  email text UNIQUE,
  phone text UNIQUE,
  vehicle_number text,
  vehicle_type text,
  status text DEFAULT 'available'::text CHECK (status = ANY (ARRAY['available'::text, 'busy'::text, 'offline'::text])),
  address text,
  latitude numeric,
  longitude numeric,
  created_at timestamp without time zone DEFAULT now(),
  password text NOT NULL,
  CONSTRAINT workers_pkey PRIMARY KEY (id)
);