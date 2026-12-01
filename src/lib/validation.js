import { z } from 'zod';

export const SUPPORTED_PLATFORMS = [
  'TikTok',
  'LinkedIn',
  'YouTube',
  'Instagram',
  'X / Twitter',
  'Reddit',
  'Facebook',
  'Other',
];

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Email or username is required').max(150),
  password: z.string().min(1, 'Password is required').max(200),
});

export const setupAdminSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(150),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(40)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Username can only contain letters, numbers, - and _'),
  displayName: z.string().trim().min(1, 'Display name is required').max(80),
  password: z.string().min(10, 'Password must be at least 10 characters').max(200),
  setupToken: z.string().optional(),
});

export const sourceSchema = z.object({
  platform: z.enum(SUPPORTED_PLATFORMS).default('Other'),
  originalUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || /^https?:\/\//i.test(v), 'Source URL must start with http:// or https://')
    .optional()
    .default(''),
  originalAuthor: z.string().trim().max(120).optional().default(''),
  discoveredAt: z.string().trim().max(40).optional().default(''),
  notes: z.string().trim().max(4000).optional().default(''),
  isPublic: z.boolean().default(true),
});

export const tiptapDocSchema = z.object({
  type: z.literal('doc'),
  content: z.array(z.any()).optional().default([]),
});

export const articleSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  slug: z
    .string()
    .trim()
    .min(1, 'Slug is required')
    .max(200)
    .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens'),
  description: z.string().trim().max(500).optional().default(''),
  contentJson: tiptapDocSchema,
  status: z.enum(['draft', 'published']).default('draft'),
  coverImageUrl: z.string().trim().max(500).optional().default(''),
  audioUrl: z.string().trim().max(500).optional().default(''),
  audioDurationSeconds: z.number().int().min(0).max(36000).optional().default(0),
  publishedAt: z.string().trim().max(60).nullable().optional(),
  topicIds: z.array(z.string().trim().min(1)).max(10).optional().default([]),
  tags: z.array(z.string().trim().min(1).max(50)).max(20).optional().default([]),
  source: sourceSchema.optional(),
});

export const topicSchema = z.object({
  name: z.string().trim().min(1, 'Topic name is required').max(80),
  slug: z
    .string()
    .trim()
    .min(1, 'Slug is required')
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens'),
  description: z.string().trim().max(300).optional().default(''),
  icon: z.string().trim().max(40).optional().default(''),
});

export const commentSubmitSchema = z.object({
  articleId: z.string().trim().min(1),
  authorName: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  authorEmail: z.string().trim().email('Please enter a valid email address').max(150),
  content: z
    .string()
    .trim()
    .min(3, 'Comment must be at least 3 characters')
    .max(2000, 'Comment cannot exceed 2000 characters'),
  turnstileToken: z.string().optional().default(''),
});

export const commentModerateSchema = z.object({
  status: z.enum(['approved', 'rejected', 'pending']),
});

export const settingsUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  bio: z.string().trim().max(1000).optional(),
  siteName: z.string().trim().min(1).max(80).optional(),
  siteTagline: z.string().trim().max(200).optional(),
  siteDescription: z.string().trim().max(500).optional(),
  aboutIntro: z.string().trim().max(5000).optional(),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(10, 'New password must be at least 10 characters').max(200),
});
