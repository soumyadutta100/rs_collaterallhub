<?php
declare(strict_types=1);
$cfg = require __DIR__ . '/config/db.php';
$u = $cfg['user'];
$h = fn(string $s) => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
$initials = implode('', array_map(fn($w) => mb_strtoupper(mb_substr($w, 0, 1)), array_slice(preg_split('/\s+/', trim($u['name'])), 0, 2)));
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>RS Collateral Hub</title>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<header><div class="wrap">
  <a class="brand" href="#home" aria-label="RS Collateral Hub home"><span class="logo">RS</span>RS Collateral Hub</a>
  <nav id="nav"></nav>
  <!-- Logged-in user comes from config/db.php; replace with your sign-in later -->
  <div class="user"><span class="av"><?= $h($initials) ?></span><div><b><?= $h($u['name']) ?></b><small><?= $h($u['role']) ?></small></div></div>
</div></header>
<main><div class="wrap" id="view"><p class="sub">Loading…</p></div></main>
<footer>
  <div class="wrap cols">
    <div><h4>Products</h4><div id="fprod"></div></div>
    <div><h4>Client Folders &amp; Outreach</h4><a href="#clients">Client Folders</a><a href="#outreach">Outreach Log</a></div>
    <div><h4>Quick Actions</h4><a href="#upload">+ Upload PDF</a><a href="#home">Home</a><a href="#" id="fppt" data-hist-ppt>Company Final PPT</a></div>
  </div>
  <div class="bar"><div class="wrap"><a href="#home">RS Collateral Hub</a> • <a href="#clients">Open Internal Repository</a> • RS Software</div></div>
</footer>
<div class="ov" id="ov"><div class="modal" id="modal" role="dialog" aria-modal="true"></div></div>
<div class="toast" id="toast" role="status"></div>
<script src="assets/js/app.js"></script>
</body>
</html>
