import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
  .object({
    full_name: z.string().min(2, "Full name must be at least 2 characters"),
    username: z.string().min(3, "Username must be at least 3 characters").regex(/^[a-zA-Z0-9_.-]+$/, "Letters, numbers, underscores, or dots only"),
    email: z.string().email("Enter a valid email address"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export const tripSchema = z
  .object({
    title: z.string().min(3, "Trip title is required"),
    starting_location: z.string().min(2, "Starting location is required"),
    destination: z.coerce.number().min(1, "Select a destination"),
    departure_date: z.string().min(1, "Departure date is required"),
    return_date: z.string().min(1, "Return date is required"),
    travelers_count: z.coerce.number().min(1, "At least 1 traveler").max(50, "Maximum 50 travelers"),
    travel_type: z.enum(["solo", "couple", "family", "group", "business"]),
    total_budget: z.coerce.number().min(0, "Budget cannot be negative"),
    currency: z.string().length(3, "3-letter currency code"),
    preferred_transport: z.string().min(1),
    accommodation_preference: z.string().min(1),
    notes: z.string().optional(),
  })
  .refine((data) => data.return_date >= data.departure_date, {
    message: "Return date must be on or after departure date",
    path: ["return_date"],
  });

export const expenseSchema = z.object({
  category: z.enum(["transportation", "accommodation", "food", "activities", "shopping", "miscellaneous"]),
  title: z.string().min(2, "Title is required"),
  amount: z.coerce.number().min(0.01, "Amount must be greater than zero"),
  currency: z.string().length(3),
  expense_date: z.string().min(1, "Date is required"),
  notes: z.string().optional(),
  is_estimated: z.boolean().default(false),
});

export const reviewSchema = z.object({
  title: z.string().min(3, "Review headline is required"),
  comment: z.string().min(10, "Share at least 10 characters of feedback"),
  score: z.coerce.number().min(1).max(5),
});
