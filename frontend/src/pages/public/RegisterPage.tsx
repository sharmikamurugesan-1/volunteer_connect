import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api, ensureCsrfCookie, extractApiError } from "@/lib/api";

const registerSchema = z.object({
  full_name: z.string().min(2, "Full name is required"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email("Valid email required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  requested_role: z.enum(["VOLUNTEER", "ORGANIZER", "ZONE_LEAD"]),
});

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { requested_role: "VOLUNTEER" },
  });

  const onSubmit = async (values: RegisterForm) => {
    try {
      await ensureCsrfCookie();
      await api.post("/auth/register/", values);
      toast.success(
        values.requested_role === "VOLUNTEER"
          ? "Account created! You can now sign in."
          : "Account created with PENDING approval. An Administrator will review your role request."
      );
      navigate("/login");
    } catch (err) {
      toast.error(extractApiError(err, "Registration failed."));
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-[rgba(201,244,90,0.22)] bg-[#102719] p-8 shadow-2xl">
        <div className="font-mono-code text-[11px] uppercase tracking-widest text-[#C9F45A]">Join Platform</div>
        <h1 className="mt-1 font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Create Account</h1>
        <p className="mt-1.5 text-sm text-[#C1CBB9]">
          Minimal synthetic profile only. Never enter sensitive personal IDs or addresses.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#C1CBB9]">Full Name</label>
            <input {...register("full_name")} className="mt-1.5 w-full rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3.5 py-2.5 text-sm text-[#F2F0D9] focus:border-[#C9F45A] focus:outline-none" />
            {errors.full_name && <p className="mt-1 text-xs text-red-400">{errors.full_name.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#C1CBB9]">Username</label>
            <input {...register("username")} className="mt-1.5 w-full rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3.5 py-2.5 text-sm text-[#F2F0D9] focus:border-[#C9F45A] focus:outline-none" />
            {errors.username && <p className="mt-1 text-xs text-red-400">{errors.username.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#C1CBB9]">Email</label>
            <input {...register("email")} type="email" className="mt-1.5 w-full rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3.5 py-2.5 text-sm text-[#F2F0D9] focus:border-[#C9F45A] focus:outline-none" />
            {errors.email && <p className="mt-1 text-xs text-red-400">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#C1CBB9]">Password</label>
            <input {...register("password")} type="password" className="mt-1.5 w-full rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3.5 py-2.5 text-sm text-[#F2F0D9] focus:border-[#C9F45A] focus:outline-none" />
            {errors.password && <p className="mt-1 text-xs text-red-400">{errors.password.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#C1CBB9]">Role</label>
            <select {...register("requested_role")} className="mt-1.5 w-full rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3.5 py-2.5 text-sm text-[#F2F0D9]">
              <option value="VOLUNTEER">Volunteer</option>
              <option value="ORGANIZER">Organizer (Requires Admin Approval)</option>
              <option value="ZONE_LEAD">Zone Lead (Requires Admin Approval)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-[#C9F45A] py-3 text-sm font-bold text-[#09180F] hover:bg-[#B6DC51] disabled:opacity-50"
          >
            {isSubmitting ? "Creating account..." : "Register"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#C1CBB9]">
          Already registered?{" "}
          <Link to="/login" className="font-semibold text-[#C9F45A] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
