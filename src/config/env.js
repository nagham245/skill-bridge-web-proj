const { z } = require('zod');

const isProd = () => process.env.NODE_ENV === 'production';

// Comma-separated list of frontend origins allowed by CORS, Socket.IO and the CSRF origin check
const getAllowedOrigins = () =>
  (process.env.CLIENT_URL || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    DATABASE_URL: z
      .string()
      .min(1, 'is required')
      .refine((v) => /^postgres(ql)?:\/\//.test(v), 'must be a postgresql:// connection string'),
    JWT_SECRET: z.string().min(1, 'is required'),
    JWT_EXPIRES_IN: z.string().min(1).default('7d'),
    CLIENT_URL: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (env.JWT_SECRET.length < 32) {
        ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'must be at least 32 characters in production' });
      }
      if (!env.CLIENT_URL) {
        ctx.addIssue({ code: 'custom', path: ['CLIENT_URL'], message: 'is required in production (the frontend URL)' });
      }
    }
  });

// Fails fast at startup with a readable list of what is wrong
function validateEnv() {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
  }
  if (!isCloudinaryConfigured()) {
    console.warn('Cloudinary is not configured: file uploads will return 503 until CLOUDINARY_* variables are set.');
  }
  return result.data;
}

module.exports = { validateEnv, getAllowedOrigins, isCloudinaryConfigured, isProd };
