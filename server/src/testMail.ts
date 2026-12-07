import "dotenv/config";
import { sendMail } from "./utils/email.js";

const ok = await sendMail(process.env.SMTP_USER as string, "Freshkart test", "<h3>Email works!</h3>");
console.log(ok ? "Email sent. Check your inbox." : "Email failed. See the error above.");
process.exit(0);