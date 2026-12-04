import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { extractApiError } from "@/lib/api";

const loginSchema = z.object({
  email: z.string().min(1, "Email or username is required"),
  password: z.string().min(1, "Password is required"),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginForm) => {
    try {
      const user = await login(values.email, values.password);
      toast.success(`Welcome back, ${user.full_name}`);
      navigate(user.redirect_portal);
    } catch (err) {
      toast.error(extractApiError(err, "Invalid credentials."));
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-[rgba(201,244,90,0.22)] bg-[#102719] p-8 shadow-2xl">
        <div className="font-mono-code text-[11px] uppercase tracking-widest text-[#C9F45A]">Role-Based Entry</div>
        <h1 className="mt-1 font-display text-3xl font-extrabold uppercase text-[#F2F0D9]">Sign in to VolunteerConnect</h1>
        <p className="mt-1.5 text-sm text-[#C1CBB9]">Access for Volunteers, Organizers, Zone Leads & Administrators.</p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold uppercase tracking-wider text-[#9BA99E]">Email or Username</label>
            <input
              id="login-email"
              {...register("email")}
              type="text"
              placeholder="you@volunteerconnect.local"
              className="mt-1.5 w-full rounded-xl border border-[rgba(244,247,242,0.1)] bg-[#070E0A] px-3.5 py-2.5 text-sm text-[#F4F7F2] focus:border-[#BEF264] focus:outline-none"
            />
            {errors.email && <p className="mt-1 text-xs text-red-400">{errors.email.message}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-xs font-semibold uppercase tracking-wider text-[#9BA99E]">Password</label>
              <span className="text-[11px] text-[#9BA99E]">Contact Admin for reset</span>
            </div>
            <input
              id="login-password"
              {...register("password")}
              type="password"
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-[rgba(244,247,242,0.1)] bg-[#070E0A] px-3.5 py-2.5 text-sm text-[#F4F7F2] focus:border-[#BEF264] focus:outline-none"
            />
            {errors.password && <p className="mt-1 text-xs text-red-400">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-[#C9F45A] py-3 text-sm font-bold text-[#09180F] hover:bg-[#B6DC51] disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#C1CBB9]">
          Need an account?{" "}
          <Link to="/register" className="font-semibold text-[#C9F45A] hover:underline">
            Register here
          </Link>
        </p>
      </div>
    </div>
  );
}
