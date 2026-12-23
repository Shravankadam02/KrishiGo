import { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { HiArrowLeft } from "react-icons/hi";
import {
  MdLocationOn,
  MdVerified,
  MdWarning,
  MdCheckCircle,
  MdCheck,
  MdSchedule,
  MdPayment,
  MdStar,
  MdGavel,
  MdPhone,
} from "react-icons/md";
import { FaTractor } from "react-icons/fa";
import FarmerLayout from "../../components/layout/FarmerLayout";
import api from "../../services/api";
import { formatPrice, formatDate } from "../../utils/helpers";

const statusConfig = {
  pending: {
    label: "Pending",
    mr: "प्रलंबित",
    color: "bg-yellow-100 text-yellow-700",
  },
  confirmed: {
    label: "Confirmed",
    mr: "निश्चित",
    color: "bg-blue-100 text-blue-700",
  },
  in_progress: {
    label: "In Progress",
    mr: "सुरू आहे",
    color: "bg-purple-100 text-purple-700",
  },
  completed: {
    label: "Completed",
    mr: "पूर्ण झाले",
    color: "bg-green-100 text-green-700",
  },
  cancelled_farmer: {
    label: "Cancelled",
    mr: "रद्द केले",
    color: "bg-red-100 text-red-700",
  },
  cancelled_owner: {
    label: "Cancelled",
    mr: "रद्द केले",
    color: "bg-red-100 text-red-700",
  },
  disputed: {
    label: "Disputed",
    mr: "वादग्रस्त",
    color: "bg-orange-100 text-orange-700",
  },
  expired: {
    label: "Expired",
    mr: "कालबाह्य",
    color: "bg-gray-100 text-gray-600",
  },
};

export default function BookingDetail() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const lang = localStorage.getItem("language") || "en";

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [paying, setPaying] = useState(false);
  const [feedback, setFeedback] = useState(
    searchParams.get("paymentPending") === "1"
      ? {
          type: "error",
          text: "Your booking is saved! Complete the online payment below to mark it paid.",
        }
      : null
  );

  // Modals
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [showRateModal, setShowRateModal] = useState(searchParams.get("action") === "rate");
  const [ratingForm, setRatingForm] = useState({
    overall: 5,
    equipmentQuality: 5,
    operatorBehavior: 5,
    timeliness: 5,
    comment: "",
  });
  const [submittingRate, setSubmittingRate] = useState(false);

  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeForm, setDisputeForm] = useState({ type: "equipment_service", description: "" });
  const [submittingDispute, setSubmittingDispute] = useState(false);

  const fetchBooking = useCallback(async () => {
    try {
      const { data } = await api.get(`/api/bookings/${id}`);
      setBooking(data.booking);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    api
      .get(`/api/bookings/${id}`)
      .then(({ data }) => {
        if (active) setBooking(data.booking);
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleRazorpayPayment = async (paymentType) => {
    if (!window.Razorpay) {
      setFeedback({ type: "error", text: "Razorpay SDK failed to load. Refresh and try again." });
      return;
    }
    setPaying(true);
    setFeedback(null);
    try {
      const { data } = await api.post("/api/payments/create-order", {
        bookingId: booking._id,
        paymentType,
      });
      const options = {
        key: data.keyId,
        amount: data.order.amount,
        currency: "INR",
        name: "KrishiGo",
        description:
          paymentType === "advance"
            ? `Advance for ${booking.equipment?.type?.replace(/_/g, " ")}`
            : `Payment for ${booking.equipment?.type?.replace(/_/g, " ")}`,
        order_id: data.order.id,
        handler: async (response) => {
          try {
            await api.post("/api/payments/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              bookingId: booking._id,
              paymentType,
            });
            setFeedback({ type: "success", text: "Payment verified successfully!" });
            fetchBooking();
          } catch (verifyErr) {
            setFeedback({ type: "error", text: verifyErr.response?.data?.message || "Payment verification failed" });
          }
        },
        theme: { color: "#2D6A4F" },
      };
      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (resp) => {
        setFeedback({
          type: "error",
          text: resp?.error?.description || "Payment failed. Please try again.",
        });
      });
      rzp.open();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Payment initialization failed" });
    } finally {
      setPaying(false);
    }
  };

  const handleCancel = async () => {
    setCancelling(true);
    setFeedback(null);
    try {
      const { data } = await api.put(`/api/bookings/${id}/cancel`, {
        reason: cancelReason.trim() || "Cancelled by farmer",
      });
      setShowCancelModal(false);
      setFeedback({ type: "success", text: data.penaltyMessage || "Booking cancelled" });
      fetchBooking();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Cancel failed" });
    } finally {
      setCancelling(false);
    }
  };

  const handleRateSubmit = async (e) => {
    e.preventDefault();
    setSubmittingRate(true);
    setFeedback(null);
    try {
      await api.put(`/api/bookings/${id}/rate`, ratingForm);
      setShowRateModal(false);
      setFeedback({ type: "success", text: "Thank you for your rating!" });
      fetchBooking();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to submit rating" });
    } finally {
      setSubmittingRate(false);
    }
  };

  const handleDisputeSubmit = async (e) => {
    e.preventDefault();
    if (!disputeForm.description.trim()) {
      setFeedback({ type: "error", text: "Please describe the issue" });
      return;
    }
    setSubmittingDispute(true);
    setFeedback(null);
    try {
      await api.post(`/api/bookings/${id}/dispute`, disputeForm);
      setShowDisputeModal(false);
      setFeedback({ type: "success", text: "Dispute filed. Our team will review it shortly." });
      fetchBooking();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to file dispute" });
    } finally {
      setSubmittingDispute(false);
    }
  };

  if (loading)
    return (
      <FarmerLayout>
        <div className="flex flex-col gap-4 p-4 pt-12">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-3xl h-28 animate-pulse" />
          ))}
        </div>
      </FarmerLayout>
    );

  if (!booking)
    return (
      <FarmerLayout>
        <div className="flex flex-col items-center justify-center h-64 gap-3">
          <p className="text-neutral-400 font-semibold">Booking not found</p>
          <button
            onClick={() => navigate("/farmer/bookings")}
            className="text-[#2D6A4F] font-bold text-sm"
          >
            Go Back
          </button>
        </div>
      </FarmerLayout>
    );

  const awaitingAdvance =
    booking.status === "confirmed" &&
    booking.advance?.required &&
    !booking.advance?.collected;
  const status = awaitingAdvance
    ? {
        label: "Awaiting Advance",
        mr: "आगाऊ रक्कम आवश्यक",
        color: "bg-amber-100 text-amber-800",
      }
    : (statusConfig[booking.status] || statusConfig.pending);
  const canRate =
    (booking.status === "completed" || booking.status === "cancelled_owner") &&
    !booking.farmerRating?.submittedAt;
  const canDispute = ["confirmed", "in_progress", "completed"].includes(booking.status);

  const advanceReasonText = {
    high_value: "High-value booking (> ₹5,000)",
    cancellation_pattern: "Recent monthly cancellations",
    low_rating: "Trust verification safeguard",
    peak_season: "Peak season commitment",
  }[booking.advance?.reason] || "Booking commitment advance";

  return (
    <FarmerLayout>
      {/* Header */}
      <div className="bg-white px-4 pt-12 pb-4 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/farmer/bookings")}
            className="w-9 h-9 rounded-xl bg-[#F7F5F0] flex items-center justify-center"
          >
            <HiArrowLeft size={18} className="text-neutral-600" />
          </button>
          <div className="flex-1">
            <h1 className="font-black text-neutral-900 text-base">
              {lang === "en" ? "Booking Details" : "बुकिंग तपशील"}
            </h1>
            <p className="text-xs text-neutral-400">
              #{booking._id.slice(-8).toUpperCase()}
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${status.color}`}
          >
            {lang === "en" ? status.label : status.mr}
          </span>
        </div>
      </div>

      <div className="px-4 py-4 flex flex-col gap-4">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-2xl text-xs font-semibold border ${
              feedback.type === "success"
                ? "bg-green-50 border-green-200 text-green-700"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Equipment card */}
        <div className="bg-white rounded-3xl p-4 shadow-sm flex gap-3 items-center">
          <div className="w-16 h-16 rounded-2xl overflow-hidden flex-shrink-0">
            {booking.equipment?.photos?.[0] ? (
              <img
                src={booking.equipment.photos[0]}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-[#2D6A4F]/10 flex items-center justify-center">
                <FaTractor size={24} className="text-[#2D6A4F]" />
              </div>
            )}
          </div>
          <div className="flex-1">
            <p className="font-black text-neutral-900 capitalize">
              {booking.equipment?.type?.replace(/_/g, " ")}
            </p>
            <div className="flex items-center gap-1 mt-1">
              <MdLocationOn size={12} className="text-neutral-400" />
              <span className="text-xs text-neutral-400">
                {booking.equipment?.village}, {booking.equipment?.taluka}
              </span>
            </div>
          </div>
        </div>

        {/* Booking info */}
        <div className="bg-white rounded-3xl p-4 shadow-sm">
          <h3 className="font-black text-neutral-900 text-sm mb-3">
            {lang === "en" ? "Booking Info" : "बुकिंग माहिती"}
          </h3>
          <div className="flex flex-col gap-2">
            {[
              {
                label: lang === "en" ? "Service Date" : "सेवा तारीख",
                value: formatDate(booking.serviceDate),
              },
              {
                label: lang === "en" ? "Land Size" : "जमीन आकार",
                value: `${booking.landSize?.toFixed(2)} acres`,
              },
              {
                label: lang === "en" ? "Price per Acre" : "प्रति एकर किंमत",
                value: formatPrice(booking.pricePerAcre),
              },
              {
                label: lang === "en" ? "Total Amount" : "एकूण रक्कम",
                value: formatPrice(booking.totalPrice),
                bold: true,
              },
              {
                label: lang === "en" ? "Payment Status" : "देयक स्थिती",
                value: booking.paymentStatus,
              },
            ].map((item, i) => (
              <div
                key={i}
                className="flex justify-between py-2 border-b border-neutral-50 last:border-0"
              >
                <span className="text-neutral-400 text-xs">{item.label}</span>
                <span
                  className={`text-xs ${item.bold ? "font-black text-[#2D6A4F]" : "font-semibold text-neutral-700"}`}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Owner info */}
        <div className="bg-white rounded-3xl p-4 shadow-sm">
          <h3 className="font-black text-neutral-900 text-sm mb-3">
            {lang === "en" ? "Owner Details" : "मालक तपशील"}
          </h3>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#2D6A4F] flex items-center justify-center">
              <span className="text-white font-black">
                {booking.owner?.name?.[0]}
              </span>
            </div>
            <div className="flex-1">
              <p className="font-black text-neutral-900 text-sm">
                {booking.owner?.name}
              </p>
              <div className="flex items-center gap-1 mt-0.5">
                <MdVerified size={12} className="text-[#2D6A4F]" />
                <span className="text-xs text-neutral-400">
                  {lang === "en" ? "KYC Verified" : "KYC सत्यापित"}
                </span>
              </div>
            </div>
            {booking.owner?.phone && (
              <a
                href={`tel:${booking.owner.phone}`}
                className="px-3 py-2 rounded-xl bg-[#2D6A4F]/10 text-[#2D6A4F] text-xs font-bold flex items-center gap-1"
              >
                <MdPhone size={14} />
                {booking.owner.phone}
              </a>
            )}
          </div>
        </div>

        {/* Advance payment info + Pay Advance CTA */}
        {booking.advance?.required && (
          <div
            className={`rounded-3xl p-4 ${
              booking.advance.collected
                ? "bg-green-50 border border-green-200"
                : awaitingAdvance
                  ? "bg-amber-50 border-2 border-amber-300 shadow-sm"
                  : "bg-amber-50 border border-amber-200"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  {booking.advance.collected ? (
                    <MdCheckCircle size={16} className="text-green-600" />
                  ) : (
                    <MdWarning size={16} className="text-amber-600" />
                  )}
                  <p
                    className={`font-black text-sm ${
                      booking.advance.collected ? "text-green-700" : "text-amber-800"
                    }`}
                  >
                    {booking.advance.collected
                      ? lang === "en"
                        ? "Advance Paid — Booking Confirmed"
                        : "आगाऊ दिले — बुकिंग निश्चित"
                      : awaitingAdvance
                        ? lang === "en"
                          ? "Owner Accepted! Advance Required to Confirm"
                          : "मालकाने स्वीकारले! निश्चितीसाठी आगाऊ आवश्यक"
                        : lang === "en"
                          ? "Advance Will Be Required After Approval"
                          : "मंजुरीनंतर आगाऊ रक्कम आवश्यक असेल"}
                  </p>
                </div>
                <p
                  className={`text-xs ${
                    booking.advance.collected ? "text-green-600" : "text-amber-700"
                  }`}
                >
                  {formatPrice(booking.advance.amount)} · {advanceReasonText}
                  {!booking.advance.collected &&
                    awaitingAdvance &&
                    " · Pay advance now so the owner can begin service and unlock phone contact."}
                </p>
              </div>
              {!booking.advance.collected &&
                booking.status === "confirmed" && (
                  <button
                    onClick={() => handleRazorpayPayment("advance")}
                    disabled={paying}
                    className="px-4 py-2.5 bg-[#E76F51] text-white text-xs font-black rounded-xl shrink-0 disabled:opacity-60 shadow-sm"
                  >
                    {paying ? "Opening..." : `Pay ${formatPrice(booking.advance.amount)}`}
                  </button>
                )}
            </div>
          </div>
        )}

        {/* Booking timeline */}
        <div className="bg-white rounded-3xl p-4 shadow-sm">
          <h3 className="font-black text-neutral-900 text-sm mb-3">
            {lang === "en" ? "Timeline" : "टाइमलाइन"}
          </h3>
          <div className="flex flex-col gap-3">
            {[
              {
                label: lang === "en" ? "Booking Created" : "बुकिंग तयार केली",
                date: booking.createdAt,
                done: true,
              },
              {
                label: lang === "en" ? "Owner Accepted Request" : "मालकाने विनंती स्वीकारली",
                date:
                  booking.status === "pending"
                    ? booking.ownerResponseDeadline
                    : null,
                done: ["confirmed", "in_progress", "completed"].includes(
                  booking.status,
                ),
                pending: booking.status === "pending",
              },
              ...(booking.advance?.required
                ? [
                    {
                      label:
                        lang === "en"
                          ? `Advance Payment (${formatPrice(booking.advance.amount)})`
                          : `आगाऊ देयक (${formatPrice(booking.advance.amount)})`,
                      done: Boolean(booking.advance.collected),
                      pending: awaitingAdvance,
                    },
                  ]
                : []),
              {
                label: lang === "en" ? "Service Completed" : "सेवा पूर्ण झाली",
                date: booking.completedAt,
                done: ["in_progress", "completed"].includes(booking.status),
              },
              {
                label:
                  lang === "en" ? "Payment Confirmed" : "देयक निश्चित झाले",
                date: booking.paymentConfirmedAt,
                done: booking.status === "completed",
              },
            ].map((step, i) => (
              <div key={i} className="flex items-start gap-3">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                    step.done
                      ? "bg-[#2D6A4F]"
                      : step.pending
                        ? "bg-amber-400"
                        : "bg-neutral-200"
                  }`}
                >
                  {step.done && <MdCheck size={12} className="text-white" />}
                  {step.pending && (
                    <MdSchedule size={12} className="text-white" />
                  )}
                </div>
                <div className="flex-1">
                  <p
                    className={`text-xs font-bold ${
                      step.done ? "text-neutral-800" : "text-neutral-400"
                    }`}
                  >
                    {step.label}
                  </p>
                  {step.date && (
                    <p className="text-[11px] text-neutral-400 mt-0.5">
                      {formatDate(step.date)}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pay Now button — online payment for pending, confirmed, or in_progress bookings */}
        {booking.paymentMethod === "online" &&
          ["pending", "confirmed", "in_progress"].includes(booking.status) &&
          booking.paymentStatus !== "collected" && (
            <motion.button
              whileTap={{ scale: 0.97 }}
              disabled={paying}
              onClick={() =>
                handleRazorpayPayment(
                  booking.advance?.collected ? "remaining" : "full",
                )
              }
              className="w-full flex items-center justify-center gap-2 py-4 bg-[#E76F51] text-white font-black rounded-2xl text-base shadow-lg disabled:opacity-60"
            >
              <MdPayment size={20} />
              {paying
                ? "Opening Razorpay..."
                : `${lang === "en" ? "Pay Online Now" : "आता ऑनलाइन द्या"} — ${formatPrice(
                    booking.advance?.collected
                      ? booking.totalPrice - booking.advance.amount
                      : booking.totalPrice,
                  )}`}
            </motion.button>
          )}

        {/* Payment Receipt summary */}
        {booking.paymentStatus === "collected" && (
          <div className="bg-green-50 border border-green-200 rounded-3xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <MdCheckCircle size={20} className="text-green-600 shrink-0" />
              <div>
                <p className="font-black text-green-800 text-sm">
                  {lang === "en" ? "Payment Completed" : "देयक पूर्ण झाले"}
                </p>
                {booking.payment?.razorpayPaymentId && (
                  <p className="text-[11px] text-green-700 font-mono">
                    ID: {booking.payment.razorpayPaymentId}
                  </p>
                )}
              </div>
            </div>
            <span className="font-black text-green-700 text-sm">
              {formatPrice(booking.totalPrice)}
            </span>
          </div>
        )}

        {/* Submitted Rating summary */}
        {booking.farmerRating?.submittedAt && (
          <div className="bg-amber-50 border border-amber-200 rounded-3xl p-4">
            <div className="flex items-center justify-between mb-1">
              <p className="font-black text-amber-900 text-sm">
                {lang === "en" ? "Your Rating for Equipment & Owner" : "तुमचे रेटिंग"}
              </p>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-xs font-black">
                ★ {booking.farmerRating.overall}/5
              </span>
            </div>
            {booking.farmerRating.comment && (
              <p className="text-xs text-amber-800 mt-1">{booking.farmerRating.comment}</p>
            )}
          </div>
        )}

        {/* Rate button */}
        {canRate && (
          <button
            onClick={() => setShowRateModal(true)}
            className="w-full flex items-center justify-center gap-2 py-3.5 bg-amber-50 text-amber-700 font-black rounded-2xl text-sm border-2 border-amber-200"
          >
            <MdStar size={18} />
            {lang === "en" ? "Rate Equipment & Owner" : "उपकरण आणि मालकाला रेट करा"}
          </button>
        )}

        {/* File Dispute button */}
        {canDispute && (
          <button
            onClick={() => setShowDisputeModal(true)}
            className="w-full flex items-center justify-center gap-2 py-3 bg-white text-neutral-600 font-bold rounded-2xl text-xs border border-neutral-200"
          >
            <MdGavel size={16} />
            {lang === "en" ? "Report an Issue / File Dispute" : "तक्रार नोंदवा"}
          </button>
        )}

        {/* Cancel button */}
        {["pending", "confirmed"].includes(booking.status) && (
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => setShowCancelModal(true)}
            disabled={cancelling}
            className="w-full py-4 bg-red-50 text-red-500 font-black rounded-2xl text-sm border-2 border-red-100 disabled:opacity-60"
          >
            {lang === "en" ? "Cancel Booking" : "बुकिंग रद्द करा"}
          </motion.button>
        )}

        <div className="h-4" />
      </div>

      {/* Cancel Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4">
            <h3 className="font-black text-neutral-900 text-base">Cancel Booking?</h3>
            <p className="text-xs text-neutral-500">
              Late cancellations may incur a cancellation penalty based on service proximity.
            </p>
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Reason for cancellation (optional)"
              className="w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]"
            />
            <div className="flex gap-2">
              <button
                onClick={() => setShowCancelModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-neutral-100 text-neutral-600 text-xs font-bold"
              >
                Keep Booking
              </button>
              <button
                onClick={handleCancel}
                disabled={cancelling}
                className="flex-1 py-2.5 rounded-xl bg-red-500 text-white text-xs font-bold disabled:opacity-60"
              >
                {cancelling ? "Cancelling..." : "Confirm Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rating Modal */}
      {showRateModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleRateSubmit} className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4">
            <h3 className="font-black text-neutral-900 text-base">Rate Equipment & Owner</h3>
            {[
              { key: "overall", label: "Overall Experience" },
              { key: "equipmentQuality", label: "Equipment Quality" },
              { key: "operatorBehavior", label: "Owner / Operator Behavior" },
              { key: "timeliness", label: "Timeliness" },
            ].map((field) => (
              <div key={field.key}>
                <label className="text-xs font-bold text-neutral-500 block mb-1.5">
                  {field.label}
                </label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingForm((f) => ({ ...f, [field.key]: star }))}
                      className={`w-9 h-9 rounded-xl font-black text-sm ${
                        ratingForm[field.key] >= star
                          ? "bg-amber-400 text-white"
                          : "bg-neutral-100 text-neutral-400"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <textarea
              rows={3}
              value={ratingForm.comment}
              onChange={(e) => setRatingForm((f) => ({ ...f, comment: e.target.value }))}
              placeholder="Share feedback about the equipment & owner..."
              className="w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowRateModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-neutral-100 text-neutral-600 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingRate}
                className="flex-1 py-2.5 rounded-xl bg-[#2D6A4F] text-white text-xs font-bold disabled:opacity-60"
              >
                {submittingRate ? "Submitting..." : "Submit Rating"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Dispute Modal */}
      {showDisputeModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleDisputeSubmit} className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4">
            <h3 className="font-black text-neutral-900 text-base">File a Dispute</h3>
            <div>
              <label className="text-xs font-bold text-neutral-500 block mb-1">Issue Type</label>
              <select
                value={disputeForm.type}
                onChange={(e) => setDisputeForm((f) => ({ ...f, type: e.target.value }))}
                className="w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]"
              >
                <option value="equipment_service">Equipment / Service Quality</option>
                <option value="pricing">Pricing Mismatch</option>
                <option value="behavioral">Behavioral Issue</option>
                <option value="force_majeure">Weather / Force Majeure</option>
              </select>
            </div>
            <textarea
              rows={3}
              required
              value={disputeForm.description}
              onChange={(e) => setDisputeForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Describe what went wrong..."
              className="w-full p-3 rounded-2xl border-2 border-neutral-200 bg-[#F7F5F0] text-sm focus:outline-none focus:border-[#2D6A4F]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowDisputeModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-neutral-100 text-neutral-600 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingDispute}
                className="flex-1 py-2.5 rounded-xl bg-[#E76F51] text-white text-xs font-bold disabled:opacity-60"
              >
                {submittingDispute ? "Submitting..." : "Submit Dispute"}
              </button>
            </div>
          </form>
        </div>
      )}
    </FarmerLayout>
  );
}
