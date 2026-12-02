/**
 * MessMate Validation Schemas
 * Zod schemas for client-side forms & server-side validation.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name is required (min 2 characters)'),
  email: z.string().email('Please enter a valid email address'),
  phoneNumber: z.string().min(11, 'Please enter a valid phone number').optional().or(z.literal('')),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string().min(6, 'Please confirm your password'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const onboardingSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  phoneNumber: z.string().min(11, 'Valid mobile number required'),
  preferredLanguage: z.enum(['bn', 'en']),
  timezone: z.string().default('Asia/Dhaka'),
});

export const createMessSchema = z.object({
  name: z.string().min(3, 'Mess name must be at least 3 characters'),
  address: z.string().optional(),
  breakfastUnit: z.number().min(0).max(5).default(0.5),
  lunchUnit: z.number().min(0).max(5).default(1.0),
  dinnerUnit: z.number().min(0).max(5).default(1.0),
  breakfastDeadline: z.string().default('22:00'),
  lunchDeadline: z.string().default('09:00'),
  dinnerDeadline: z.string().default('16:00'),
});

export const managerOverrideSchema = z.object({
  memberId: z.string().min(1, 'Member ID required'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid date YYYY-MM-DD required'),
  mealPeriod: z.enum(['breakfast', 'lunch', 'dinner']),
  newStatus: z.enum(['on', 'off']),
  reason: z.string().min(3, 'Reason is mandatory for transparency and audit compliance'),
});

export const addExpenseSchema = z.object({
  title: z.string().min(2, 'Expense title is required'),
  category: z.enum([
    'food',
    'rent',
    'electricity',
    'gas',
    'water',
    'internet',
    'cleaning',
    'maintenance',
    'transportation',
    'household_supplies',
    'emergency',
    'other',
  ]),
  amountTaka: z.number().positive('Amount must be greater than zero'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid date YYYY-MM-DD required'),
  payerMemberId: z.string().min(1, 'Payer must be selected'),
  walletId: z.string().optional(),
  notes: z.string().optional(),
});

export const addDepositSchema = z.object({
  memberId: z.string().min(1, 'Member must be selected'),
  amountTaka: z.number().positive('Deposit amount must be positive'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid date YYYY-MM-DD required'),
  walletId: z.string().min(1, 'Target wallet must be selected'),
  isAdvance: z.boolean().default(false),
  notes: z.string().optional(),
});

export const noticeSchema = z.object({
  title: z.string().min(3, 'Notice title required'),
  content: z.string().min(10, 'Notice content must be at least 10 characters'),
  isPinned: z.boolean().default(false),
  expiresAt: z.string().optional(),
});

export const pollSchema = z.object({
  question: z.string().min(5, 'Poll question is required'),
  options: z.array(z.string().min(1)).min(2, 'At least 2 options required'),
  isMultipleChoice: z.boolean().default(false),
  isAnonymous: z.boolean().default(false),
  expiresAt: z.string().optional(),
});

export const complaintSchema = z.object({
  title: z.string().min(3, 'Subject required'),
  description: z.string().min(10, 'Please describe the issue in detail'),
  isAnonymous: z.boolean().default(false),
});
