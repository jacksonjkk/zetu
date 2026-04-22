# Zetu Backend

Express + TypeScript backend wired to Supabase.

## Setup

1. Copy env file:
   - `cp .env.example .env`
2. Fill in Supabase values in `.env`.
3. Install deps:
   - `npm install`
4. Run dev server:
   - `npm run dev`

## Database Migrations

- Apply schema in order from `supabase/sql/`:
  - `001_init_schema.sql`
  - `002_vendor_menu_enhancements.sql`
  - `003_backfill_food_options_from_description.sql`
  - `004_order_item_selected_food_options.sql`
  - `005_cart_items.sql`

Default base URL: `http://localhost:4000`

## Environment Variables

- `PORT` (default `4000`)
- `CORS_ORIGIN` (default `http://localhost:5173`)
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

## Routes

- `GET /api/health`
  - Health check

- `POST /api/auth/login`
  - Creates a bearer session from Supabase email/password
  - Body:
    ```json
    {
      "email": "vendor@example.com",
      "password": "secret123"
    }
    ```

- `POST /api/auth/register`
  - Creates auth user + role profile and returns bearer session
  - Body (role-specific naming):
    ```json
    {
      "email": "vendor@example.com",
      "password": "secret123",
      "role": "vendor",
      "phone": "+254712345678",
      "businessName": "Campus Bites"
    }
    ```
  - Notes:
    - `phone` is required for all roles
    - `student`/`admin` require `fullName`
    - `vendor` requires `businessName` (accepts `fullName` as fallback for older clients)
    - `vendor` can also send `address` and the account email is copied to `vendor_profiles.email`
    - `rider` requires `displayName` (accepts `fullName` as fallback for older clients)
    - `rider` can also send `vehicleType`

- `GET /api/auth/session`
  - Requires bearer token
  - Returns authenticated user id + role

- `POST /api/contact`
  - Creates a row in `contact_messages`
  - Body:
    ```json
    {
      "name": "Jane Doe",
      "email": "jane@example.com",
      "subject": "Need help",
      "message": "Hello team"
    }
    ```

- `GET /api/menu?vendorId=<uuid>&category=<text>&onlyAvailable=true`
  - Lists menu items

- `GET /api/student/restaurants?category=<text>&q=<text>`
  - Returns restaurant cards shaped for StudentInterface

- `GET /api/admin/dashboard`
  - Requires bearer token with admin role
  - Returns admin stats, recent orders, vendors, riders

- `GET /api/vendor/dashboard`
  - Requires bearer token with vendor/admin role
  - Returns vendor stats, orders, menu for VendorInterface

- `PATCH /api/vendor/orders/:orderId/status`
  - Requires bearer token with vendor/admin role

- `PATCH /api/vendor/menu/:menuItemId/availability`
  - Requires bearer token with vendor/admin role

- `POST /api/vendor/menu`
  - Requires bearer token with vendor/admin role
  - Creates a menu item for the authenticated vendor
  - Body:
    ```json
    {
      "name": "Fish Sauce",
      "category": "lunch",
      "description": "Spiced rice with chicken",
      "imageUrl": "data:image/jpeg;base64,...",
      "foodOptions": ["ugali", "rice", "chapati"],
      "price": 350,
      "available": true
    }
    ```
  - Notes:
    - `category` must be one of: `breakfast`, `lunch`, `supper`
    - `imageUrl` accepts either an `http(s)` URL or a `data:image/...` string from uploaded files
    - When a `data:image/...` payload is provided, backend uploads it to Supabase Storage bucket `foods` and stores only the resulting public URL in `menu_items.image_url`
    - `foodOptions` is stored in `menu_items.food_options` (text array)

- `GET /api/rider/dashboard`
  - Requires bearer token with rider/admin role
  - Returns rider stats, current order, available orders

- `POST /api/rider/orders/:orderId/accept`
  - Requires bearer token with rider/admin role

- `POST /api/rider/orders/:orderId/complete`
  - Requires bearer token with rider/admin role

- `PATCH /api/rider/status`
  - Requires bearer token with rider/admin role

- `POST /api/orders`
  - Creates order + order items
  - Requires `Authorization: Bearer <supabase_access_token>`
  - Body:
    ```json
    {
      "vendorId": "<uuid>",
      "deliveryAddress": "University Hostel Block A",
      "note": "No onions",
      "items": [
        {
          "menuItemId": "<uuid>",
          "quantity": 2,
          "selectedOptions": ["ugali", "rice"]
        }
      ]
    }
    ```

- `GET /api/cart`
  - Requires bearer token
  - Returns current student's server-side cart items

- `POST /api/cart/items`
  - Requires bearer token
  - Adds/merges a cart line
  - Body:
    ```json
    {
      "menuItemId": "<uuid>",
      "quantity": 1,
      "selectedOptions": ["ugali", "rice"]
    }
    ```

- `PATCH /api/cart/items/:cartItemId`
  - Requires bearer token
  - Updates quantity of one cart line

- `DELETE /api/cart/items/:cartItemId`
  - Requires bearer token
  - Removes one cart line

- `DELETE /api/cart`
  - Requires bearer token
  - Clears entire cart

## Notes

- Auth is validated with Supabase via access token.
- Writes are performed with service-role client after server-side validation.
- Keep `SUPABASE_SERVICE_ROLE_KEY` server-only.
- Frontend role dashboards use protected routes after signing in via `/api/auth/login`.
