const { z } = require('zod');

const optionalDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .optional()
  .or(z.literal(''));

const createVehicleSchema = z.object({
  vehicleCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,20}$/, 'Invalid vehicle code'),
  registrationNumber: z.string().trim().toUpperCase().min(4).max(20),
  vehicleType: z.enum(['CAR', 'SCOOTER']),
  make: z.string().trim().min(2).max(60),
  model: z.string().trim().min(1).max(60),
  year: z.coerce.number().int().min(2005).max(2035).optional(),
  color: z.string().trim().max(30).optional().or(z.literal('')),
  transmission: z.enum(['MANUAL', 'AUTOMATIC']).default('MANUAL'),
  hasDualControl: z.boolean().default(false),
  fuelType: z.string().trim().max(25).default('Petrol'),
  status: z.enum(['AVAILABLE', 'MAINTENANCE', 'BREAKDOWN', 'RETIRED']).default('AVAILABLE'),
  insuranceExpiry: optionalDate,
  lastServiceDate: optionalDate,
  nextServiceDue: optionalDate,
  odometerKm: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

const updateVehicleSchema = createVehicleSchema.partial().omit({ vehicleCode: true }).extend({
  isActive: z.boolean().optional(),
});

const listVehiclesQuerySchema = z.object({
  search: z.string().trim().optional(),
  vehicleType: z.enum(['CAR', 'SCOOTER']).optional(),
  status: z.enum(['AVAILABLE', 'MAINTENANCE', 'BREAKDOWN', 'RETIRED']).optional(),
  includeInactive: z.enum(['true', 'false']).optional(),
});

module.exports = {
  createVehicleSchema,
  updateVehicleSchema,
  listVehiclesQuerySchema,
};
