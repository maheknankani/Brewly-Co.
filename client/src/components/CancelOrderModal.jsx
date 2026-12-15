import React, { useState, useEffect } from 'react';
import { X, AlertTriangle, RefreshCw, Banknote, CreditCard } from 'lucide-react';

const CANCELLATION_REASONS = [
  'Ordered by mistake',
  'Need to change delivery address or items',
  'Delivery is taking longer than expected',
  'Found a better alternative',
  'Other'
];

export const CancelOrderModal = ({ order, onClose, onConfirmCancel }) => {
  const [selectedReason, setSelectedReason] = useState(CANCELLATION_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setSelectedReason(CANCELLATION_REASONS[0]);
    setCustomReason('');
    setErrorMsg('');
    setIsSubmitting(false);
  }, [order?.id]);

  if (!order) return null;

  const finalReason = selectedReason === 'Other' ? customReason.trim() : selectedReason;
  const isPaidStripe = Boolean(order.stripePaymentId) && order.paymentStatus === 'Paid';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!finalReason || finalReason.length < 3) {
      setErrorMsg('Please enter a valid cancellation reason (at least 3 characters).');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const res = await onConfirmCancel(order.id, finalReason);
      if (res?.success) {
        onClose();
      } else {
        setErrorMsg(res?.message || res?.error || 'Could not cancel this order.');
      }
    } catch (err) {
      setErrorMsg('Network error while cancelling order. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto flex items-center justify-center p-4 bg-espresso-950/75 backdrop-blur-sm animate-fadeIn">
      <div
        onClick={() => !isSubmitting && onClose()}
        className="fixed inset-0"
      />
      <div className="relative bg-cream-100 border border-cream-300 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl z-10">
        <div className="flex items-start justify-between gap-3 border-b border-cream-300 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-red-100 text-red-700 border border-red-200 flex items-center justify-center shrink-0">
              <AlertTriangle size={20} />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-red-700 block">
                Confirm Cancellation
              </span>
              <h3 className="font-serif text-xl font-bold text-espresso-900">
                Cancel Order #{order.id}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-full text-espresso-900/60 hover:text-espresso-900 hover:bg-cream-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className={`p-3 rounded-2xl border text-xs flex items-start gap-2.5 ${
            isPaidStripe
              ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
              : 'bg-cream-200/70 border-cream-300 text-espresso-900/80'
          }`}>
            {isPaidStripe ? <CreditCard size={16} className="shrink-0 mt-0.5 text-indigo-700" /> : <Banknote size={16} className="shrink-0 mt-0.5 text-forest-700" />}
            <div>
              {isPaidStripe ? (
                <span>
                  Paid via Stripe (<strong>${Number(order.total || 0).toFixed(2)}</strong>). Confirming will initiate a refund back to your original payment method.
                </span>
              ) : (
                <span>
                  Cash on Delivery order (<strong>${Number(order.total || 0).toFixed(2)}</strong>). No refund is required and purchased stock will be restored.
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-espresso-900">
              Select Cancellation Reason *
            </label>
            <div className="space-y-1.5">
              {CANCELLATION_REASONS.map((reason) => (
                <label
                  key={reason}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                    selectedReason === reason
                      ? 'bg-cream-200 border-forest-700 font-semibold text-espresso-900'
                      : 'bg-cream-50 border-cream-300 text-espresso-900/80 hover:bg-cream-200/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="cancelReason"
                    value={reason}
                    checked={selectedReason === reason}
                    onChange={() => setSelectedReason(reason)}
                    className="accent-forest-700"
                  />
                  <span>{reason}</span>
                </label>
              ))}
            </div>
          </div>

          {selectedReason === 'Other' && (
            <div>
              <label className="block text-xs font-bold text-espresso-900 mb-1">
                Please describe your reason *
              </label>
              <textarea
                rows={3}
                required
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Tell us why you want to cancel this order..."
                className="w-full bg-cream-50 border border-cream-300 rounded-xl p-2.5 text-xs text-espresso-900 focus:outline-none focus:border-forest-700"
              />
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 bg-cream-200 hover:bg-cream-300 text-espresso-900 font-semibold text-xs py-2.5 px-4 rounded-xl border border-cream-300 transition-colors cursor-pointer disabled:opacity-50"
            >
              Keep Order
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {isSubmitting && <RefreshCw size={13} className="animate-spin" />}
              <span>{isSubmitting ? 'Cancelling...' : 'Confirm Cancellation'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
