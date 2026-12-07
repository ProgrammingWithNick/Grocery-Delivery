import { transporter } from "../config/mailer.js";
import { User } from "../models/index.js";

// stop names or product names from breaking the email HTML
const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

// Never throws: a failed email must not break an order.
export const sendMail = async (to: string, subject: string, html: string): Promise<boolean> => {
  try {
    await transporter.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to,
      subject,
      html,
    });
    return true;
  } catch (err) {
    console.error("Email failed:", err);
    return false;
  }
};

const layout = (title: string, body: string) => `
  <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:20px;border:1px solid #eee;border-radius:8px">
    <h2 style="color:#16a34a;margin-top:0">Freshkart</h2>
    <h3>${title}</h3>
    ${body}
    <p style="color:#888;font-size:12px;margin-top:24px">Thank you for shopping with Freshkart.</p>
  </div>`;

// ---------- Order placed ----------
export const notifyOrderPlaced = async (order: any) => {
  const user = await User.findById(order.userId).select("name email");
  if (!user) return;

  const rows = order.items
    .map((i: any) => `<tr><td>${esc(i.name)} x ${esc(i.quantity)}</td><td align="right">₹${esc(i.price * i.quantity)}</td></tr>`)
    .join("");

  const html = layout(
    `Hi ${esc(user.name)}, your order is placed`,
    `<table width="100%" cellpadding="4">${rows}
       <tr><td>Delivery</td><td align="right">₹${esc(order.deliveryFee)}</td></tr>
       <tr><td>Tax</td><td align="right">₹${esc(order.tax)}</td></tr>
       <tr><td><b>Total</b></td><td align="right"><b>₹${esc(order.total)}</b></td></tr>
     </table>
     <p>Payment: ${esc(String(order.paymentMethod).toUpperCase())}</p>
     <p>Your delivery code: <b style="font-size:20px">${esc(order.deliveryOtp)}</b><br>
     Share it with the delivery partner only when you receive your order.</p>
     <p style="color:#888;font-size:12px">Order ID: ${esc(order._id)}</p>`
  );

  await sendMail(user.email, "Your Freshkart order is placed", html);
};

// ---------- Order status changed ----------
const STATUS_TEXT: Record<string, string> = {
  Confirmed: "Your order has been confirmed.",
  Preparing: "We are preparing your order.",
  "Out for Delivery": "Your order is on the way.",
  Delivered: "Your order was delivered. Enjoy!",
  Cancelled: "Your order was cancelled.",
};

export const notifyOrderStatus = async (order: any) => {
  const text = STATUS_TEXT[order.status];
  if (!text) return; // no email for "Placed"

  const user = await User.findById(order.userId).select("name email");
  if (!user) return;

  const html = layout(
    `Order ${esc(order.status)}`,
    `<p>Hi ${esc(user.name)},</p><p>${text}</p>
     <p style="color:#888;font-size:12px">Order ID: ${esc(order._id)}</p>`
  );

  await sendMail(user.email, `Order ${order.status}`, html);
};

// ---------- Welcome (after register) ----------
export const notifyWelcome = async (user: { name: string; email: string }) => {
  const html = layout(
    `Welcome, ${esc(user.name)}!`,
    `<p>Your Freshkart account is ready. Fresh groceries are one tap away.</p>`
  );
  await sendMail(user.email, "Welcome to Freshkart", html);
};

// ---------- Login alert ----------
export const notifyLogin = async (user: { name: string; email: string }) => {
  const time = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const html = layout(
    "New login to your account",
    `<p>Hi ${esc(user.name)},</p>
     <p>You logged in on <b>${esc(time)}</b> (IST).</p>
     <p>If this was not you, change your password now.</p>`
  );
  await sendMail(user.email, "New login to your Freshkart account", html);
};