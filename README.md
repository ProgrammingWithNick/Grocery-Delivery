# FreshKart – Grocery Delivery Website

A full-stack online grocery delivery platform built with the MERN stack and TypeScript.
It has three user roles: **Customer**, **Admin** and **Delivery Partner**.

> MCA Semester 4 – Internship Project

## Live Demo

- Frontend: `<your-frontend-url>`
- Backend API: `<your-backend-url>/api/health`

## Features

### Customer
- Register and login with JWT authentication
- Browse products with search, category filter, price range and sorting
- Flash deals page (biggest discounts first)
- Cart that checks stock and updates prices
- Save, edit and delete delivery addresses, with a default address
- Checkout with **Cash on Delivery** or **online payment (Razorpay)**
- Live order tracking on a map, with a 6-digit delivery code
- Email notifications (welcome, login alert, order and status updates)

### Admin
- Dashboard with totals, revenue and recent orders
- Add, edit and manage products, with image upload to Cloudinary
- View all orders and change their status
- Assign delivery partners to orders
- Create, activate and deactivate delivery partners

### Delivery Partner
- Separate login (own token)
- See available orders and accept them
- Mark an order as picked up, and share live location
- Complete the delivery by entering the customer's code (the partner never sees it)

### Background jobs (Inngest)
- Cancel unpaid online orders after 30 minutes and restore stock
- Daily low-stock check
- Monthly deals email to customers

## Tech Stack

| Part | Technology |
|---|---|
| Frontend | React, Vite, TypeScript, Tailwind CSS, Axios, React Router |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB Atlas with Mongoose |
| Authentication | JWT, bcryptjs |
| Payments | Razorpay |
| Image upload | Multer, Cloudinary |
| Email | Nodemailer |
| Background jobs | Inngest |
| Deployment | Vercel |

## Project Structure

```
Grocery Delivery/
├── client/                 # Frontend (React + Vite)
│   └── src/
│       ├── components/
│       ├── context/        # Auth and Cart
│       ├── hooks/
│       ├── lib/            # API helpers, Razorpay
│       └── pages/          # customer, admin, delivery
└── server/                 # Backend (Express + MongoDB)
    ├── server.ts
    └── src/
        ├── config/         # database, cloudinary, mailer
        ├── controllers/
        ├── inngest/        # background jobs
        ├── middleware/
        ├── models/
        ├── routes/
        ├── utils/          # emails
        └── seed.ts         # sample products
```

## Getting Started

### Requirements
- Node.js 18 or newer
- A free MongoDB Atlas cluster
- Accounts for Cloudinary, Razorpay (test mode) and Gmail (app password)

### 1. Clone and install

```bash
git clone <your-repo-url>
cd "Grocery Delivery"

cd server
npm install

cd ../client
npm install
```

### 2. Backend environment variables

Create `server/.env` (never upload this file):

```dotenv
PORT=5000
MONGODB_URI=<your-atlas-connection-string>/freshkart?retryWrites=true&w=majority
JWT_SECRET=<a-long-random-string>
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173

# emails in this list become admins when they register or log in
ADMIN_EMAILED=<your-email>

CLOUDINARY_CLOUD_NAME=<value>
CLOUDINARY_API_KEY=<value>
CLOUDINARY_API_SECRET=<value>

SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=<your-gmail>
SMTP_PASS=<gmail-app-password>
MAIL_FROM="FreshKart <your-gmail>"

RAZORPAY_KEY_ID=<rzp_test_key>
RAZORPAY_KEY_SECRET=<rzp_test_secret>

# local development only: do not set this in production
INNGEST_DEV=1
```

### 3. Frontend environment variables

Create `client/.env`:

```dotenv
VITE_API_URL=http://localhost:5000/api
VITE_CURRENCY_SYMBOL=₹
```

### 4. Load sample products

```bash
cd server
npm run seed -- --reset
```

`--reset` deletes existing products first. Run `npm run seed` without it to add or update products without deleting.

### 5. Run the project

Backend (terminal 1):

```bash
cd server
npm run server
```

Frontend (terminal 2):

```bash
cd client
npm run dev
```

Open `http://localhost:5173`.
Check the API at `http://localhost:5000/api/health`.

### 6. Background jobs (optional, local)

In a third terminal, with the backend running:

```bash
npx inngest-cli@latest dev -u http://localhost:5000/api/inngest
```

Open `http://localhost:8288` to see and run the jobs.

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| Customer | `<customer-email>` | `<password>` |
| Admin | `<admin-email>` | `<password>` |
| Delivery partner | `<partner-email>` | `<password>` |

The admin account is the email listed in `ADMIN_EMAILED`. Delivery partners are created by the admin under **Admin → Delivery Partners**.

## How to Test the Full Flow

1. **Customer:** register, add products to the cart, add an address, and place an order.
2. **Admin:** open **Orders** and change the status to **Confirmed**.
3. **Delivery partner:** log in at `/delivery/login`, open **Available**, and accept the order.
4. **Partner:** press **Mark picked up**, and turn on **Share Location**.
5. **Customer:** open the order page and watch the live location on the map.
6. **Partner:** press **Complete delivery** and enter the 6-digit code shown on the customer's order page.

### Testing online payment (Razorpay test mode)

No real money is used. In the payment window choose **Netbanking**, pick any bank, and click **Success**. UPI IDs and real QR payments do not work in test mode.

## API Overview

| Area | Base path | Access |
|---|---|---|
| Auth | `/api/auth` | public / logged in |
| Products | `/api/products` | public (admin to change) |
| Addresses | `/api/addresses` | customer |
| Orders | `/api/orders` | customer (admin for all orders) |
| Payments | `/api/payments` | customer |
| Delivery | `/api/delivery` | partner (admin to create) |
| Admin | `/api/admin` | admin |
| Upload | `/api/upload` | logged in / admin |
| Inngest | `/api/inngest` | background jobs |

## Design Decisions

- Prices, totals and stock are calculated on the **server**, so the browser can never change what a customer pays.
- Stock is reserved when an order is placed and returned if the order is cancelled.
- The delivery code is hidden from the delivery partner, so a delivery can only be completed with the customer's code.
- Customers, admins and delivery partners use separate tokens, so one role cannot call another role's routes.

## Known Limitations

- Live tracking refreshes every few seconds (polling), not with WebSockets.
- Razorpay payments are confirmed from the browser. A webhook would also handle customers who close the tab after paying.
- Product reviews on the product page are sample data.
- Refunds are done manually from the Razorpay dashboard.

## Author

ProgrammingWithNick