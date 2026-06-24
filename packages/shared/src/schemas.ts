import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(6, 'Senha deve ter no mínimo 6 caracteres'),
});

export const registerSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(6, 'Senha deve ter no mínimo 6 caracteres'),
  fullName: z.string().min(2, 'Nome deve ter no mínimo 2 caracteres'),
  role: z.enum(['client', 'provider']),
});

export const adminCreateRegistrationSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(6, 'Senha deve ter no mínimo 6 caracteres'),
  fullName: z.string().min(2, 'Nome deve ter no mínimo 2 caracteres'),
  role: z.enum(['admin', 'provider', 'client']),
});

export const adminResetPasswordSchema = z.object({
  password: z.string().min(6, 'Senha deve ter no mínimo 6 caracteres'),
});

export const providerProfileSchema = z.object({
  name: z.string().min(2, 'Nome obrigatório'),
  phone: z.string().min(10, 'Telefone inválido'),
  bio: z.string().optional(),
  address: z.string().min(3, 'Endereço obrigatório'),
  neighborhood: z.string().min(2, 'Bairro obrigatório'),
  city: z.string().min(2, 'Cidade obrigatória'),
  state: z.string().length(2, 'UF com 2 letras'),
  professionIds: z.array(z.string()).min(1, 'Selecione ao menos uma profissão'),
  subServiceIds: z.array(z.string()).min(1, 'Selecione ao menos um sub-serviço'),
});

export const clientProfileSchema = z.object({
  name: z.string().min(2, 'Nome obrigatório'),
  phone: z.string().min(10, 'Telefone inválido'),
});

export const serviceRequestSchema = z.object({
  professionId: z.string().uuid(),
  subServiceId: z.string().uuid().optional(),
  providerId: z.string().uuid(),
  description: z.string().min(5, 'Descreva o problema'),
  address: z.string().min(3),
  neighborhood: z.string().min(2),
  city: z.string().min(2),
  state: z.string().length(2),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

export const professionSchema = z.object({
  groupId: z.string().uuid(),
  name: z.string().min(2),
  slug: z.string().min(2),
  description: z.string().optional(),
  iconKey: z.string().optional(),
  sortOrder: z.number().int().default(0),
});

export const subServiceSchema = z.object({
  professionId: z.string().uuid(),
  name: z.string().min(2),
  slug: z.string().min(2),
  sortOrder: z.number().int().default(0),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type AdminCreateRegistrationInput = z.infer<typeof adminCreateRegistrationSchema>;
export type AdminResetPasswordInput = z.infer<typeof adminResetPasswordSchema>;
export type ProviderProfileInput = z.infer<typeof providerProfileSchema>;
export type ClientProfileInput = z.infer<typeof clientProfileSchema>;
export type ServiceRequestInput = z.infer<typeof serviceRequestSchema>;
