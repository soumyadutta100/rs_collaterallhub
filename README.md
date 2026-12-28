# Collateral Hub (PHP + MySQL)

A sales collateral manager: 4 sample products with master brochures, components and subcomponents, Company Final PPT, date-wise client folders, version history, and an outreach log.

All names and data in this repository are fictional.

## Features
- Product catalog with master brochures, components and subcomponents
- Version history for every document
- Date-wise client folders that link to the latest brochures
- Outreach log
- Upload validation and prepared SQL statements

## Tech stack
PHP 8.1+, MySQL / MariaDB, vanilla JavaScript, CSS

## Run locally (XAMPP)
1. Install XAMPP with **PHP 8.1+**. Start **Apache** and **MySQL** in the XAMPP Control Panel.
2. Copy this folder to `C:\xampp\htdocs\collateral-hub` (macOS/Linux: `/Applications/XAMPP/htdocs/` or `/opt/lampp/htdocs/`).
3. Import the database **once**: open http://localhost/phpmyadmin, choose Import, select `database.sql`. (CLI: `mysql -u root < database.sql`.)
4. Check `config/db.php`: XAMPP defaults (`root`, empty password) already work. Change them for any other server.
5. Allow bigger uploads in `php.ini` (XAMPP: Config > PHP): `upload_max_filesize = 25M`, `post_max_size = 26M`. Restart Apache.
6. Make sure `uploads/` is writable by the web server (Linux: `chown -R www-data uploads` or `chmod 775 uploads`).
7. Open http://localhost/collateral-hub/

On Ubuntu with plain Apache: `sudo apt install apache2 php php-mysql mysql-server`, copy to `/var/www/html/collateral-hub`, import the SQL, and enable `AllowOverride All` so `uploads/.htaccess` applies.

## Structure
```
index.php               page shell (header, user badge, footer)
assets/css/style.css    design tokens + styles
assets/js/app.js        screens, routing, modals, fetch calls
api/bootstrap.php       PDO, validation, safe uploads, versioning helpers
api/catalog.php         products, components, subcomponents, rename
api/documents.php       version history + upload new version
api/clients.php         client folders, date entries, linked/custom items
api/outreach.php        outreach log
api/file.php            preview/download streaming
config/db.php           DB credentials, upload limits, current user
database.sql            schema + seed data
uploads/                stored files (direct web access denied)
```

## How it works
- **Versions:** every upload adds a `document_versions` row (`v2.1` becomes `v2.2`) with note, time and uploader. Older versions stay downloadable from the version badge.
- **Linked brochures:** client folders store a reference to the catalog document, not a copy, so they always show its latest version.
- **Seed data** has no real files: Preview/Download return a placeholder PDF until you upload a real version.
- **Logged-in user:** set in `config/db.php` (`user`). Replace with your sign-in later; the hub itself has no per-user locks.

## Security notes
All SQL uses PDO prepared statements. Uploads accept only `pdf`, `ppt`, `pptx`, check the file signature and size, and are stored under random names; `uploads/` is blocked from direct access and files are served by `api/file.php`. POST endpoints require an `X-Requested-With` header. There is no authentication: run it only locally or on a private network or add sign-in before exposing it.
