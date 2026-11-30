# Sarhang Backend

Express + MongoDB API for the Sarhang website (`sarhang-react`). It handles:

- **Accounts**: customer signup and login (JWT), admin login
- **Orders**: customers place Cash-on-Delivery orders; prices and promo discounts are calculated on the server
- **Order status**: customers see their order's progress and can cancel it until it ships
- **Public tracking**: order number + phone number lookup
- **Admin API**: dashboard stats, order list with search and filters, status / courier / tracking updates, customer list

## Environment variables

| Variable | What to put |
|---|---|
| `MONGODB_URI` | Local: `mongodb://localhost:27017/sarhang`. Vercel: your MongoDB Atlas connection string |
| `JWT_SECRET` | A long random string (32+ characters) |
| `JWT_EXPIRES_IN` | How long logins last, e.g. `7d` |
| `CORS_ORIGINS` | Your frontend URL(s), comma separated, e.g. `https://sarhang.vercel.app`. Empty = allow any site |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Login for the admin dashboard. The account is created automatically on first start |
| `ADMIN_PHONE` | Optional phone for the admin account |

## Run locally

```powershell
npm install
npm start
```

The API runs on `http://localhost:4000`. Check `http://localhost:4000/api/health`.

## Deploy to Vercel

1. Push this folder to GitHub (`.env` is git-ignored, so it is not uploaded).
2. In Vercel: **Add New → Project**, pick the repository. No build settings needed (`vercel.json` routes every request to `api/index.js`).
3. In **Settings → Environment Variables** add the variables above. Paste only the value (not `MONGODB_URI=`). Use your **Atlas** connection string, with the database name before the `?`, e.g. `...mongodb.net:27017/sozan?ssl=true&...` (Vercel cannot reach `localhost`).
4. In MongoDB Atlas → **Network Access**, allow `0.0.0.0/0` (Vercel has no fixed IP address).
5. Deploy (environment variable changes need a redeploy), then open `https://<your-backend>.vercel.app/api/health`. You should see `{"status":"ok","database":"connected"}`. If not, the response says what is wrong (missing variable, wrong password, blocked by Network Access…).

The admin login always follows `ADMIN_PASSWORD`: change it in Vercel and redeploy to change the admin password.
6. Put that URL in the frontend's `VITE_BACKEND_URL` (see `sarhang-react/README.md`).

## Admin dashboard

Log in on the website with `ADMIN_EMAIL` / `ADMIN_PASSWORD`; admins are sent to `/admin`. If the admin email already belonged to a customer account, it is promoted to admin but keeps its old password.

## Products

Products are stored in MongoDB and managed from **Admin Dashboard → Products**: add, edit, delete, upload photos, set price, sizes, description, badge, display order and status.

- **Active**: shown and can be ordered. **Coming soon**: shown, not orderable. **Hidden**: not on the shop (use this to take a product down without deleting it).
- The first time the server starts with an empty database it adds the original four products (`src/config/seedProducts.js`). After that the file is not used.
- Prices are always taken from the database when an order is placed, so customers can't change them in the browser.
- Photos are resized in the admin's browser (max 1400px, ~150–350 KB) and stored in MongoDB, because Vercel functions have no permanent disk. The free 512 MB Atlas tier holds well over a thousand photos. Deleting a product or removing a photo frees the space.
- Promo codes are set in `src/config/catalog.js`.

## API overview

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `/api/auth/signup` | public | Create customer account |
| POST | `/api/auth/login` | public | Log in (customer or admin) |
| GET | `/api/auth/me` | logged in | Current user |
| GET | `/api/orders/promo/:code` | public | Check a promo code |
| POST | `/api/orders` | customer | Place an order |
| GET | `/api/orders` | customer | My orders |
| GET | `/api/orders/:orderNumber` | customer | One of my orders |
| POST | `/api/orders/:orderNumber/cancel` | customer | Cancel (only before shipping) |
| POST | `/api/orders/track` | public | Track by order number + phone |
| GET | `/api/admin/stats` | admin | Dashboard numbers |
| GET | `/api/admin/orders` | admin | Orders (`?status=&q=&page=&limit=`) |
| GET | `/api/admin/orders/:id` | admin | Order details |
| PATCH | `/api/admin/orders/:id/status` | admin | Update status / courier / tracking |
| GET | `/api/admin/customers` | admin | Customers with order counts |
| GET | `/api/products` | public | Products shown on the shop |
| GET | `/api/products/:slug` | public | One product |
| GET | `/api/images/:id` | public | Uploaded product photo |
| GET | `/api/admin/products` | admin | All products, including hidden |
| POST | `/api/admin/products` | admin | Create product |
| PUT | `/api/admin/products/:id` | admin | Update product |
| DELETE | `/api/admin/products/:id` | admin | Delete product (and its uploaded photos) |
| POST | `/api/admin/images` | admin | Upload a photo (raw JPG/PNG/WebP body, max 3 MB) |
| DELETE | `/api/admin/images/:id` | admin | Discard an unsaved upload |
