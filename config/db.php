<?php
// Central configuration. Edit the DB credentials for your server.
return [
    'db' => ['host' => '127.0.0.1', 'name' => 'rs_collateral_hub', 'user' => 'root', 'pass' => '', 'charset' => 'utf8mb4'],
    'upload_dir' => dirname(__DIR__) . '/uploads',
    'max_upload_bytes' => 25 * 1024 * 1024,   // also raise upload_max_filesize / post_max_size in php.ini
    // Logged-in user shown top right and stored as "uploaded by".
    // SWAP IN real sign-in (SSO / session) here later. The hub itself is open-access.
    'user' => ['name' => 'Soumya Dutta', 'role' => 'Marketing / Admin'],
];
