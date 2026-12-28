<?php
declare(strict_types=1);
// Shared helpers for every endpoint. Requires PHP 8.1+.
$CFG = require __DIR__ . '/../config/db.php';
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

// Latest version of a document = highest version id.
const DOC_SQL  = "d.id AS document_id, d.title, d.kind, v.id AS version_id, v.version_label AS version, v.original_name, v.uploaded_at, v.uploaded_by";
const DOC_JOIN = "JOIN document_versions v ON v.id = (SELECT MAX(id) FROM document_versions WHERE document_id = d.id)";

class HttpError extends RuntimeException {}
function fail(string $msg, int $code = 400): never { throw new HttpError($msg, $code); }
set_exception_handler(function (Throwable $e) {
    $code = $e instanceof HttpError ? $e->getCode() : 500;
    if ($code === 500) error_log((string)$e);
    http_response_code($code);
    echo json_encode(['ok' => false, 'error' => $code === 500 ? 'Server error. Check the PHP error log and config/db.php.' : $e->getMessage()]);
});
function out(array $d = []): never { echo json_encode(['ok' => true] + $d, JSON_UNESCAPED_UNICODE); exit; }

function pdo(): PDO {
    static $pdo = null; global $CFG;
    if (!$pdo) {
        $c = $CFG['db'];
        $pdo = new PDO("mysql:host={$c['host']};dbname={$c['name']};charset={$c['charset']}", $c['user'], $c['pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]);
    }
    return $pdo;
}
function run(string $sql, array $p = []): void { pdo()->prepare($sql)->execute($p); }
function all(string $sql, array $p = []): array { $s = pdo()->prepare($sql); $s->execute($p); return $s->fetchAll(); }
function one(string $sql, array $p = []): array|false { $s = pdo()->prepare($sql); $s->execute($p); return $s->fetch(); }
function user(): array { global $CFG; return $CFG['user']; }

function guard_post(): void {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('POST required', 405);
    if (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'fetch') fail('Forbidden', 403);   // basic CSRF guard
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0 && !$_POST && !$_FILES) fail('Upload is larger than the server allows (post_max_size).', 413);
}
function field(string $k, int $max = 200, bool $req = true): string {
    $v = trim((string)($_POST[$k] ?? ''));
    if ($req && $v === '') fail("Please fill in: $k");
    if (mb_strlen($v) > $max) fail("$k is too long");
    return $v;
}
function id_(string $k): int {
    $v = filter_var($_POST[$k] ?? $_GET[$k] ?? null, FILTER_VALIDATE_INT);
    if (!$v || $v < 1) fail("Invalid $k");
    return $v;
}
function date_(string $k): string {
    $v = field($k); $d = DateTime::createFromFormat('Y-m-d', $v);
    if (!$d || $d->format('Y-m-d') !== $v) fail('Invalid date');
    return $v;
}
function has_file(): bool { return !empty($_FILES['file']) && $_FILES['file']['error'] !== UPLOAD_ERR_NO_FILE; }

// Validates (extension + file signature + size) and stores under a random name. Returns [relative path, original name, size].
function store_upload(): array {
    global $CFG;
    if (!has_file()) fail('Choose a file to upload.');
    $f = $_FILES['file'];
    if ($f['error'] !== UPLOAD_ERR_OK) fail('Upload failed (code ' . $f['error'] . '). Check upload_max_filesize in php.ini.');
    if ($f['size'] > $CFG['max_upload_bytes']) fail('File is too large (max ' . intdiv($CFG['max_upload_bytes'], 1048576) . ' MB).');
    $orig = mb_substr(preg_replace('/[\x00-\x1F\/\\\\]/', '_', basename($f['name'])), 0, 200);
    $ext = strtolower(pathinfo($orig, PATHINFO_EXTENSION));
    $magic = ['pdf' => '%PDF', 'pptx' => 'PK', 'ppt' => "\xD0\xCF\x11\xE0"];
    if (!isset($magic[$ext])) fail('Only PDF, PPT and PPTX files are allowed.');
    $head = (string)file_get_contents($f['tmp_name'], false, null, 0, 4);
    if (strncmp($head, $magic[$ext], strlen($magic[$ext])) !== 0) fail('The file content does not match its extension.');
    $sub = date('Y/m'); $dir = $CFG['upload_dir'] . '/' . $sub;
    if (!is_dir($dir) && !mkdir($dir, 0755, true)) fail('Upload folder is not writable.', 500);
    $name = bin2hex(random_bytes(16)) . '.' . $ext;
    if (!move_uploaded_file($f['tmp_name'], "$dir/$name")) fail('Could not save the file.', 500);
    return ["$sub/$name", $orig, (int)$f['size']];
}

function new_doc(string $kind, string $title): int {
    run('INSERT INTO documents (kind, title) VALUES (?, ?)', [$kind, $title]);
    return (int)pdo()->lastInsertId();
}
// Adds the next version (v2.1 -> v2.2). First version is $first. $file may be [null, name, 0] for a placeholder.
function add_version(int $doc, string $note, array $file, string $first = '1.0'): string {
    $r = one('SELECT version_major, version_minor FROM document_versions WHERE document_id = ? ORDER BY id DESC LIMIT 1', [$doc]);
    [$maj, $min] = $r ? [(int)$r['version_major'], (int)$r['version_minor'] + 1] : array_map('intval', explode('.', $first));
    run('INSERT INTO document_versions (document_id, version_major, version_minor, version_label, file_path, original_name, file_size, note, uploaded_by) VALUES (?,?,?,?,?,?,?,?,?)',
        [$doc, $maj, $min, "v$maj.$min", $file[0], $file[1], $file[2], $note, user()['name']]);
    return "v$maj.$min";
}
