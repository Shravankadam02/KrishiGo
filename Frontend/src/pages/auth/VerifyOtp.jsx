import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { MdArrowBack, MdArrowForward } from "react-icons/md";
import useAuthStore from "../../store/authStore";
import logo from "../../assets/logo.png";

export default function VerifyOtp() {
  const navigate = useNavigate();
  const location = useLocation();
  const phone = location.state?.phone;

  const { verifyOtp, sendOtp, isLoading, error, clearError } = useAuthStore();
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [timer, setTimer] = useState(30);
  const canResend = timer === 0;
  const inputRefs = useRef([]);

  // Redirect if no phone
  useEffect(() => {
    if (!phone) navigate("/login");
  }, [phone, navigate]);

  // Countdown timer
  useEffect(() => {
    if (timer === 0) return;
    const interval = setInterval(() => setTimer((t) => t - 1), 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const handleChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    clearError();

    // Auto focus next
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto submit when all filled
    if (newOtp.every((d) => d !== "") && value) {
      handleVerify(newOtp.join(""));
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async (customOtp) => {
    const otpValue = typeof customOtp === "string" ? customOtp : otp.join("");
    if (otpValue.length !== 6) return;

    const result = await verifyOtp(phone, otpValue);
    if (result.success) {
      if (result.isNewUser || !result.user?.isProfileComplete) {
        const preferredRole = location.state?.preferredRole;
        if (["farmer", "owner"].includes(preferredRole)) {
          useAuthStore.getState().updateUser({ role: preferredRole });
          navigate("/complete-profile");
        } else {
          navigate("/role-select");
        }
      } else {
        // Check if there's a post-login redirect
        const redirect = localStorage.getItem("postLoginRedirect");
        if (redirect) {
          localStorage.removeItem("postLoginRedirect");
          navigate(redirect);
        } else {
          navigate("/dashboard");
        }
      }
    }
  };

  const handleResend = async () => {
    setOtp(["", "", "", "", "", ""]);
    setTimer(30);
    clearError();
    await sendOtp(phone);
    inputRefs.current[0]?.focus();
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-[#F7F5F0] p-6"
      style={{ fontFamily: "'Outfit', sans-serif" }}
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <img src={logo} alt="KrishiGo" className="h-12 w-auto mx-auto mb-6" />
        </div>

        <div className="bg-white rounded-3xl p-8 shadow-sm border border-neutral-100">
          <button
            onClick={() => navigate("/login")}
            className="flex items-center gap-2 text-neutral-400 hover:text-neutral-600 text-sm mb-6 transition-colors"
          >
            <MdArrowBack size={18} />
            Change number
          </button>

          <div className="mb-8">
            <h1
              style={{ fontFamily: "'Playfair Display', serif" }}
              className="text-2xl font-black text-neutral-900 mb-2"
            >
              Verify your number
            </h1>
            <p className="text-neutral-500 text-sm">
              OTP sent to{" "}
              <span className="font-bold text-neutral-700">+91 {phone}</span>
            </p>

            {(location.state?.demoMode || import.meta.env.VITE_DEMO_MODE === "true") && (
              <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 flex items-center justify-between gap-3 shadow-xs">
                <div>
                  <p className="text-xs text-amber-900 font-bold">
                    Demo Mode Active
                  </p>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Use OTP: <code className="bg-amber-200/70 font-mono font-bold px-1.5 py-0.5 rounded text-amber-950">123456</code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const demoDigits = ["1", "2", "3", "4", "5", "6"];
                    setOtp(demoDigits);
                    clearError();
                    handleVerify(demoDigits.join(""));
                  }}
                  className="px-3 py-1.5 bg-[#2D6A4F] hover:bg-[#1B4332] text-white text-xs font-bold rounded-xl shrink-0 transition-colors shadow-sm"
                >
                  Auto-fill 123456
                </button>
              </div>
            )}
          </div>

          {/* OTP inputs */}
          <div className="flex gap-2 sm:gap-3 justify-between mb-6">
            {otp.map((digit, i) => (
              <input
                key={i}
                ref={(el) => (inputRefs.current[i] = el)}
                type="tel"
                maxLength={1}
                value={digit}
                onChange={(e) => handleChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                className={`w-10 sm:w-12 h-12 sm:h-14 text-center text-lg sm:text-xl font-black rounded-2xl border-2
                  focus:outline-none transition-all bg-[#F7F5F0]
                  ${digit ? "border-[#2D6A4F] bg-[#2D6A4F]/5 text-[#2D6A4F]" : "border-neutral-200"}
                  ${error ? "border-red-400" : ""}
                  focus:border-[#2D6A4F]`}
              />
            ))}
          </div>

          {error && (
            <p className="text-red-500 text-sm mb-4 text-center">{error}</p>
          )}

          {/* Verify button */}
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => handleVerify()}
            disabled={isLoading || otp.some((d) => d === "")}
            className="w-full flex items-center justify-center gap-2 py-4 bg-[#2D6A4F] text-white font-bold rounded-2xl text-base hover:bg-[#40916C] transition-all disabled:opacity-50"
          >
            {isLoading ? (
              <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                Verify OTP
                <MdArrowForward size={20} />
              </>
            )}
          </motion.button>

          {/* Resend */}
          <div className="text-center mt-5">
            {canResend ? (
              <button
                onClick={handleResend}
                className="text-[#2D6A4F] font-semibold text-sm hover:underline"
              >
                Resend OTP
              </button>
            ) : (
              <p className="text-neutral-400 text-sm">
                Resend OTP in{" "}
                <span className="font-bold text-neutral-600">{timer}s</span>
              </p>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
