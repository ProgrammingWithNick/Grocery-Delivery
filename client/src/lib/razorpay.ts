import toast from "react-hot-toast";
import api from "./api";

declare global {
  interface Window {
    Razorpay: any;
  }
}

// load Razorpay's payment window script once
const loadScript = () =>
  new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

export type PayResult = "paid" | "dismissed";

// opens the payment window for an existing unpaid order
export async function payForOrder(orderId: string): Promise<PayResult> {
  const loaded = await loadScript();
  if (!loaded) throw new Error("Could not load the payment window. Please check your internet.");

  const { data } = await api.post("/payments/create", { orderId });

  return new Promise<PayResult>((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: data.keyId,
      amount: data.amount,
      currency: data.currency,
      name: "FreshKart",
      description: "Grocery order",
      order_id: data.razorpayOrderId,
      prefill: data.prefill,
      theme: { color: "#2E7D32" },
      // payment done: the server checks the signature before the order becomes paid
      handler: async (response: Record<string, string>) => {
        try {
          await api.post("/payments/verify", { orderId, ...response });
          resolve("paid");
        } catch (err) {
          reject(err);
        }
      },
      modal: { ondismiss: () => resolve("dismissed") },
    });

    // a failed try: the customer can try again inside the same window
    rzp.on("payment.failed", (resp: any) => {
      toast.error(resp?.error?.description || "Payment failed. Please try again.");
    });

    rzp.open();
  });
}