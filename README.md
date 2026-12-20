# Zubic Suite Delivery website (Zubic Suit Kitchen)

A normal professional ordering app/website. No app store needed: customers open
the link in Chrome, install it to their home screen, order, pay by bank
transfer, and press **I have paid** inside the app. Staff tap **Staff Login**,
see "Login needed", enter the staff code, check the bank alert, press
**Confirm payment** and choose how many minutes the food will take
(10, 20, 30, 35, 40, 45, 50 or 75). The customer then sees
**Payment confirmed** under **My Order** using only the phone number they
ordered with. There is no order code for customers to remember.

## How it works

- One zero-dependency Node.js server (`server.js`, Node 18+). No packages to install.
- Menu and prices are checked on the server, so a customer cannot change a price.
- Orders are saved in a JSON file (`data/orders.json`, or `$DATA_DIR/orders.json`).
- Staff code is read from the `STAFF_CODE` environment variable and checked on
  the server. It is never inside the web page. Wrong tries are slowed down.
- PWA: `public/manifest.webmanifest` + `public/sw.js`, so Chrome can install it.
- Delivery fee ₦1,500 for outside delivery; room/table orders have no fee.
- Transfer account shown to customers: Muoneke Ngozika Blessing, First Bank
  3112935981. Phone 09124139804, delivery 09013909479.

## Run on this computer

```bash
cd zubic-suit-kitchen-website
cp .env.example .env   # then edit .env and set STAFF_CODE to the real staff code
node server.js         # open http://localhost:3000
```

## Put it online on Render (free web service)

1. Create a free account at https://render.com (sign up with email or GitHub).
   Never share the account password in chat.
2. Put this folder in a GitHub repository (private is fine). Do **not** upload
   `.env` — `.gitignore` already excludes it and the orders data.
3. In Render: **New + → Web Service**, connect the repository.
   - Runtime: Node
   - Build command: `echo "No build needed"` (or leave the default)
   - Start command: `node server.js`
   - Instance type: **Free**
   Or use **New + → Blueprint** and Render reads `render.yaml` in this folder.
4. In the service **Environment** tab add:
   - `STAFF_CODE` = the staff code the owner chose (type it only in Render)
   - `PORT` is set by Render automatically; do not add it.
5. Deploy. Render gives a link like `https://zubic-suit-kitchen.onrender.com`.
   That is the link to send customers on WhatsApp/Facebook and to install from
   Chrome (three dots → Install and create shortcut → Add).
6. A custom domain (optional, paid at a registrar) can be added later in
   Render → Settings → Custom Domains, so people can also find it by searching.

Railway works the same way (Node service + `STAFF_CODE` variable + start
command `node server.js`). Vercel alone is not suitable for this single
server + file database design; it would need an external database.

## Honest limits and costs

- **Free Render services sleep** after about 15 minutes without visitors. The
  first customer after a sleep waits roughly a minute while it wakes up.
- **Free Render disk is not persistent:** orders saved in `data/orders.json`
  can be lost when the service restarts or is redeployed. For real daily use,
  either upgrade to a paid instance with a persistent disk (uncomment the
  `disk:` and `DATA_DIR=/var/data` lines in `render.yaml`), or move orders to
  a hosted database. Check current prices on Render before paying; a small
  paid instance plus 1 GB disk is the usual next step.
- Payment is manual by design: the customer transfers to the First Bank
  account and presses **I have paid**; staff check the bank alert before
  pressing Confirm. Automatic bank confirmation would need a payment company
  (Paystack/Flutterwave/Moniepoint) account connected later.
- Anyone who knows a customer's phone number could type it under My Order and
  see that order's receipt, so customers should keep their number private.
- Change the staff code any time by editing `STAFF_CODE` in Render and
  redeploying/restarting. Only give the code to trusted hotel staff.
