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

// ---------- Monthly deals (promo) ----------
type Deal = { name: string; price: number; originalPrice?: number | null; image?: string | null };

export const buildDealsEmail = (userName: string, deals: Deal[]) => {
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

  // group the deals into rows of 3
  const rows: Deal[][] = [];
  for (let i = 0; i < deals.length; i += 3) rows.push(deals.slice(i, i + 3));

  const rowsHtml = rows
    .map((row) => {
      const cells = row
        .map(
          (p) => `
          <td style="width: 33%; padding: 8px; vertical-align: top;">
            <div style="border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; text-align: center;">
              ${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" style="width: 100%; height: 100px; object-fit: cover;" />` : ""}
              <div style="padding: 10px;">
                <p style="margin: 0; font-size: 13px; font-weight: 600; color: #111827;">${esc(p.name)}</p>
                <p style="margin: 4px 0 0; font-size: 15px; font-weight: 700; color: #16a34a;">
                  ₹${Number(p.price).toFixed(2)}
                  ${
                    p.originalPrice && p.originalPrice > p.price
                      ? `<span style="font-size: 11px; color: #9ca3af; text-decoration: line-through; margin-left: 4px;">₹${Number(p.originalPrice).toFixed(2)}</span>`
                      : ""
                  }
                </p>
              </div>
            </div>
          </td>`
        )
        .join("");

      // fill empty cells so the last row keeps the same column width
      const empty = '<td style="width: 33%; padding: 8px;"></td>'.repeat(3 - row.length);
      return `<tr>${cells}${empty}</tr>`;
    })
    .join("");

  return `
  <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: auto; border: 1px solid #e5e7eb; border-radius: 16px; overflow: hidden;">
    <div style="background: linear-gradient(135deg, #f97316, #fb923c); padding: 24px 28px;">
      <h2 style="color: #fff; margin: 0; font-size: 20px;">Fresh Picks Just For You!</h2>
      <p style="color: rgba(255,255,255,0.85); margin: 6px 0 0; font-size: 13px;">
        Exclusive offers to kick off your month right
      </p>
    </div>

    <div style="padding: 28px;">
      <p style="margin: 0 0 20px; font-size: 15px; color: #374151;">
        Hi <strong>${esc(userName)}</strong>, check out this month's top picks!
      </p>

      <table width="100%" cellpadding="0" cellspacing="0">${rowsHtml}</table>

      <div style="text-align: center; margin-top: 24px;">
        <a href="${esc(clientUrl)}/products"
           style="display: inline-block; background: #16a34a; color: #fff; padding: 12px 32px; border-radius: 12px; text-decoration: none; font-weight: 600; font-size: 14px;">
          Shop All Deals →
        </a>
      </div>
    </div>
  </div>`;
};

export const notifyMonthlyDeals = async (user: { name: string; email: string }, deals: Deal[]) => {
  if (deals.length === 0) return false;
  return sendMail(user.email, "Fresh picks just for you 🛒", buildDealsEmail(user.name, deals));
};