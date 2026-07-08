const { z } = require('zod');

const createReportSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  waste_type: z.string().min(2),
});

const assignReportsSchema = z.object({
  driver_id: z.string().uuid(),
  report_ids: z.array(z.string().uuid()).min(1),
  route_meta: z
    .object({
      start_location: z
        .object({
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
          address: z.string().trim().min(1).optional(),
        })
        .optional(),
      optimized_order: z.array(z.string().uuid()).min(1).optional(),
      total_distance_meters: z.number().nonnegative().optional(),
      total_duration_seconds: z.number().nonnegative().optional(),
      overview_polyline: z.string().trim().min(1).optional(),
      path_coordinates: z
        .array(
          z.object({
            lat: z.number().min(-90).max(90),
            lng: z.number().min(-180).max(180),
          }),
        )
        .min(2)
        .optional(),
      waypoints: z
        .array(
          z.object({
            report_id: z.string().uuid(),
            lat: z.number().min(-90).max(90),
            lng: z.number().min(-180).max(180),
            sequence: z.number().int().nonnegative(),
          }),
        )
        .optional(),
    })
    .optional(),
});

const assignCollectionSpotRouteSchema = z.object({
  driver_id: z.string().uuid().optional(),
  collection_spot_ids: z.array(z.string().uuid()).min(2),
  route_meta: z
    .object({
      route_name: z.string().trim().min(2).max(120).optional(),
      optimized_order: z.array(z.string().uuid()).min(2).optional(),
      total_distance_meters: z.number().nonnegative().optional(),
      total_duration_seconds: z.number().nonnegative().optional(),
      overview_polyline: z.string().trim().min(1).optional(),
      path_coordinates: z
        .array(
          z.object({
            lat: z.number().min(-90).max(90),
            lng: z.number().min(-180).max(180),
          }),
        )
        .min(2)
        .optional(),
      start_location: z
        .object({
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
          address: z.string().trim().min(1).optional(),
        })
        .optional(),
      end_location: z
        .object({
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
          address: z.string().trim().min(1).optional(),
        })
        .optional(),
      frequency: z.string().trim().min(2).max(40).optional(),
      scheduled_time: z.string().trim().regex(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/).optional(),
    })
    .optional(),
});

const assignExistingRouteSchema = z.object({
  route_id: z.string().uuid(),
  driver_id: z.string().uuid(),
});

const collectionStatusSchema = z.object({
  status: z.enum(['completed']),
});

module.exports = {
  createReportSchema,
  assignReportsSchema,
  assignCollectionSpotRouteSchema,
  assignExistingRouteSchema,
  collectionStatusSchema,
};
