import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MdArrowBack } from "react-icons/md";
import useAuthStore from "../../store/authStore";

const isDemo = import.meta.env.VITE_DEMO_MODE === "true";
const DEMO_ADMIN_EMAIL = import.meta.env.VITE_DEMO_ADMIN_EMAIL || "admin@krishigo.in";
const DEMO_ADMIN_PASSWORD = import.meta.env.VITE_DEMO_ADMIN_PASSWORD || "admin123";

export default function AdminLogin() {
  const navigate = useNavigate();
  const { adminLogin, isLoading, error, clearError } = useAuthStore();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await adminLogin(identifier, password);
    if (res.success) {
      navigate("/admin/dashboard");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F5F0] py-12 px-4 sm:px-6 lg:px-8" style={{ fontFamily: "'Outfit', sans-serif" }}>
      <div className="max-w-md w-full space-y-6 bg-white p-8 rounded-3xl shadow-sm border border-neutral-100">
        <div>
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="flex items-center gap-1.5 text-neutral-400 hover:text-neutral-700 text-xs font-semibold mb-4 transition-colors"
          >
            <MdArrowBack size={16} />
            All login options
          </button>
          <h2 className="text-center text-3xl font-black text-neutral-900" style={{ fontFamily: "'Playfair Display', serif" }}>
            Admin Login
          </h2>
          <p className="text-center text-xs text-neutral-400 mt-1">
            Sign in with your administrator email and password
          </p>

          {isDemo && (
            <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 flex items-center justify-between gap-3 text-left">
              <div>
                <p className="text-xs text-amber-900 font-bold">
                  Demo Mode Active
                </p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Email: <code className="bg-amber-200/70 font-mono font-bold px-1 rounded text-amber-950">{DEMO_ADMIN_EMAIL}</code>
                  <br />
                  Pass: <code className="bg-amber-200/70 font-mono font-bold px-1 rounded text-amber-950">{DEMO_ADMIN_PASSWORD}</code>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearError();
                  setIdentifier(DEMO_ADMIN_EMAIL);
                  setPassword(DEMO_ADMIN_PASSWORD);
                }}
                className="px-3 py-1.5 bg-[#2D6A4F] hover:bg-[#1B4332] text-white text-xs font-bold rounded-xl shrink-0 transition-colors shadow-sm"
              >
                Auto-fill
              </button>
            </div>
          )}
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                Admin Email
              </label>
              <input
                name="email"
                type="text"
                required
                className="w-full px-4 py-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-neutral-900 text-sm focus:outline-none focus:border-[#2D6A4F]"
                placeholder="admin@krishigo.in"
                value={identifier}
                onChange={(e) => {
                  clearError();
                  setIdentifier(e.target.value);
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                Password
              </label>
              <input
                name="password"
                type="password"
                required
                className="w-full px-4 py-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-neutral-900 text-sm focus:outline-none focus:border-[#2D6A4F]"
                placeholder="Enter admin password"
                value={password}
                onChange={(e) => {
                  clearError();
                  setPassword(e.target.value);
                }}
              />
            </div>
          </div>

          {error && <div className="text-red-500 text-xs text-center font-semibold">{error}</div>}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex justify-center py-3.5 px-4 rounded-2xl text-sm font-bold text-white bg-[#2D6A4F] hover:bg-[#40916C] transition-colors disabled:opacity-60"
          >
            {isLoading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
