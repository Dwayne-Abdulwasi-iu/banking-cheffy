import { z } from "zod";

export const registerSchema = z
  .object({
    firstName: z.string().min(2, "First name must be at least 2 characters"),
    lastName: z.string().min(2, "Last name must be at least 2 characters"),
    email: z.string().email("Invalid email address"),
    phone: z.string().optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number")
      .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character"),
    confirmPassword: z.string(),
    pin: z
      .string()
      .length(4, "PIN must be exactly 4 digits")
      .regex(/^\d+$/, "PIN must contain only numbers"),
    confirmPin: z.string(),
    dateOfBirth: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.pin === data.confirmPin, {
    message: "PINs do not match",
    path: ["confirmPin"],
  });

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
  pin: z
    .string()
    .length(4, "PIN must be exactly 4 digits")
    .regex(/^\d+$/, "PIN must contain only numbers"),
  totpCode: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email address"),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Must contain uppercase letter")
      .regex(/[a-z]/, "Must contain lowercase letter")
      .regex(/[0-9]/, "Must contain a number")
      .regex(/[^A-Za-z0-9]/, "Must contain a special character"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const transferSchema = z.object({
  fromAccountId: z.string().min(1, "Select a source account"),
  toAccountId: z.string().optional(),
  beneficiaryId: z.string().optional(),
  amount: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount")
    .refine((v) => parseFloat(v) > 0, "Amount must be greater than 0"),
  description: z.string().max(255).optional(),
  scheduledDate: z.string().optional(),
});

export const transferConfirmationSchema = z.object({
  fromAccountId: z.string().min(1, "Select a source account"),
  toAccountId: z.string().optional(),
  externalAccountNumber: z.string().optional(),
  externalBankName: z.string().optional(),
  beneficiaryId: z.string().optional(),
  amount: z.number().positive("Must be positive").max(10000, "Max $10,000 per transfer"),
  description: z.string().min(1, "Add a description"),
  pin: z
    .string()
    .length(4, "PIN must be exactly 4 digits")
    .regex(/^\d+$/, "PIN must contain only numbers"),
});

export const billPaymentSchema = z.object({
  accountId: z.string().min(1, "Select an account"),
  billerName: z.string().min(1, "Biller name is required"),
  billerCode: z.string().optional(),
  accountRef: z.string().min(1, "Account/reference number is required"),
  amount: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount")
    .refine((v) => parseFloat(v) > 0, "Amount must be greater than 0"),
  category: z.string().min(1, "Select a category"),
  description: z.string().max(255).optional(),
});

export const beneficiarySchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().optional(),
  accountNumber: z.string().min(8, "Invalid account number").max(20),
  routingNumber: z
    .string()
    .length(9, "Routing number must be 9 digits")
    .optional()
    .or(z.literal("")),
  bankName: z.string().optional(),
  nickname: z.string().optional(),
});

export const loanApplicationSchema = z.object({
  loanType: z.enum(["PERSONAL", "MORTGAGE", "AUTO", "STUDENT", "BUSINESS"]),
  principalAmount: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount")
    .refine((v) => parseFloat(v) >= 1000, "Minimum loan amount is $1,000"),
  termMonths: z
    .string()
    .refine((v) => parseInt(v) > 0, "Select a loan term"),
  purpose: z.string().min(10, "Please describe the purpose (min 10 chars)"),
});

export const profileUpdateSchema = z.object({
  firstName: z.string().min(2, "Min 2 characters"),
  lastName: z.string().min(2, "Min 2 characters"),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  country: z.string().optional(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Must contain uppercase letter")
      .regex(/[a-z]/, "Must contain lowercase letter")
      .regex(/[0-9]/, "Must contain a number")
      .regex(/[^A-Za-z0-9]/, "Must contain a special character"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const scheduledPaymentSchema = z.object({
  accountId: z.string().min(1, "Select an account"),
  beneficiaryId: z.string().optional(),
  billerCode: z.string().optional(),
  amount: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount")
    .refine((v) => parseFloat(v) > 0, "Amount must be greater than 0"),
  description: z.string().min(1, "Description is required"),
  frequency: z.enum(["DAILY", "WEEKLY", "BIWEEKLY", "MONTHLY", "QUARTERLY", "ANNUALLY"]),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().optional(),
});

export const supportTicketSchema = z.object({
  subject: z.string().min(5, "Subject must be at least 5 characters"),
  category: z.string().min(1, "Select a category"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
  message: z.string().min(20, "Message must be at least 20 characters"),
});

export const cardLimitSchema = z.object({
  dailyLimit: z.string().refine((v) => parseFloat(v) >= 0, "Must be a positive number"),
  monthlyLimit: z.string().refine((v) => parseFloat(v) >= 0, "Must be a positive number"),
});

export const changePinSchema = z
  .object({
    currentPin: z
      .string()
      .length(4, "PIN must be exactly 4 digits")
      .regex(/^\d+$/, "PIN must contain only numbers"),
    newPin: z
      .string()
      .length(4, "PIN must be exactly 4 digits")
      .regex(/^\d+$/, "PIN must contain only numbers"),
    confirmPin: z.string(),
  })
  .refine((data) => data.newPin === data.confirmPin, {
    message: "PINs do not match",
    path: ["confirmPin"],
  })
  .refine((data) => data.currentPin !== data.newPin, {
    message: "New PIN must be different from current PIN",
    path: ["newPin"],
  });

export const forgotPinSchema = z.object({
  email: z.string().email("Invalid email address"),
});

export const resetPinSchema = z
  .object({
    token: z.string().min(1, "Recovery token is required"),
    newPin: z
      .string()
      .length(4, "PIN must be exactly 4 digits")
      .regex(/^\d+$/, "PIN must contain only numbers"),
    confirmPin: z.string(),
  })
  .refine((data) => data.newPin === data.confirmPin, {
    message: "PINs do not match",
    path: ["confirmPin"],
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type ChangePinInput = z.infer<typeof changePinSchema>;
export type ForgotPinInput = z.infer<typeof forgotPinSchema>;
export type ResetPinInput = z.infer<typeof resetPinSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type TransferInput = z.infer<typeof transferSchema>;
export type TransferConfirmationInput = z.infer<typeof transferConfirmationSchema>;
export type BillPaymentInput = z.infer<typeof billPaymentSchema>;
export type BeneficiaryInput = z.infer<typeof beneficiarySchema>;
export type LoanApplicationInput = z.infer<typeof loanApplicationSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ScheduledPaymentInput = z.infer<typeof scheduledPaymentSchema>;
export type SupportTicketInput = z.infer<typeof supportTicketSchema>;
export type CardLimitInput = z.infer<typeof cardLimitSchema>;
