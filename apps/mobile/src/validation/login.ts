import {z} from 'zod';

/** Sign-in form. Messages are translation keys. Usernames are not case-sensitive. */
export const loginSchema = z.object({
  username: z.string().trim().min(1, 'auth.errors.usernameRequired').max(40, 'auth.errors.usernameRequired'),
  password: z.string().min(1, 'auth.errors.passwordRequired'),
});
export type LoginValues = z.infer<typeof loginSchema>;
