# E-Khata - Front End

Web-based digital ledger (udharo khata) for small shops.
Minor Project, Manmohan Memorial Polytechnic, Dept. of IT.

Stack: plain HTML, CSS and JavaScript (no libraries, no internet needed).

## Run it
Open `index.html` in a browser (or put the folder in `xampp/htdocs/ekhata` and visit `http://localhost/ekhata/`).
1. Click **Create an account**.
2. On the empty dashboard click **Load sample data** to see a full demo, or add customers yourself.

Data is stored in the browser (localStorage) until the PHP backend is connected.

## Files
| File | Purpose |
|---|---|
| `index.html`, `register.html`, `js/auth.js` | Login and register |
| `dashboard.html`, `js/dashboard.js` | Total receivable, top debtors, recent entries, 6-month chart |
| `customers.html`, `js/customers.js` | Customer list: search, filter, sort, add, edit, delete, SMS reminder |
| `ledger.html`, `js/ledger.js` | One customer's khata with running balance, print statement, CSV |
| `transactions.html`, `js/transactions.js` | All entries with filters, add credit or payment, CSV |
| `reports.html`, `js/reports.js` | Reports by period: monthly summary, top debtors, customer activity |
| `js/app.js` | Shared: sidebar, modals, forms, toasts, chart, CSV |
| `js/api.js` | **Data layer.** The only file to change when the PHP backend is ready |
| `css/style.css` | All styling (responsive, print styles for statements) |

## Connecting the PHP backend later
Every function in `js/api.js` is `async` and returns plain objects. Replace its body with a `fetch()` call:

| `api.js` function | PHP endpoint (suggested) | Method |
|---|---|---|
| `auth.register(d)` | `api/auth/register.php` | POST |
| `auth.login(u, p)` | `api/auth/login.php` | POST |
| `auth.logout()` | `api/auth/logout.php` | POST |
| `customers.list()` | `api/customers/list.php` | GET |
| `customers.get(id)` | `api/customers/get.php?id=` | GET |
| `customers.create(d)` | `api/customers/create.php` | POST |
| `customers.update(id, d)` | `api/customers/update.php` | POST |
| `customers.remove(id)` | `api/customers/delete.php` | POST |
| `transactions.list(filter)` | `api/transactions/list.php` | GET |
| `transactions.create(d)` | `api/transactions/create.php` | POST |
| `transactions.remove(id)` | `api/transactions/delete.php` | POST |

Field names match the ER diagram: `users`, `customers`, `transactions`.
In PHP: use PDO prepared statements, `password_hash()` / `password_verify()`, and PHP sessions.
`customers.list()` must return each customer with a `balance` = sum(CREDIT) - sum(PAYMENT).
