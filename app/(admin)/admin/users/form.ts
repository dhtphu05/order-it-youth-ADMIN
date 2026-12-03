import { z } from "zod";

export const userFormSchema = z.object({
  full_name: z.string().trim().min(1, "Vui lòng nhập họ tên."),
  email: z.string().trim().email("Email chưa đúng định dạng."),
  phone: z.string().trim(),
  password: z.string().min(6, "Mật khẩu cần ít nhất 6 ký tự."),
  role: z.enum(["ADMIN", "STAFF"]),
});

export type UserForm = z.infer<typeof userFormSchema>;
