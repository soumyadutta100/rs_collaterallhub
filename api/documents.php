<?php
require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {   // version history
    $id = id_('id');
    $d = one('SELECT id, title FROM documents WHERE id = ?', [$id]);
    if (!$d) fail('Document not found', 404);
    $v = all('SELECT id, version_label AS version, note, uploaded_by, uploaded_at, original_name FROM document_versions WHERE document_id = ? ORDER BY id DESC', [$id]);
    foreach ($v as $i => $row) $v[$i]['is_current'] = ($i === 0);
    out(['document' => $d, 'versions' => $v]);
}

guard_post();
if (field('action', 30) !== 'upload_version') fail('Unknown action');
$id = id_('document_id');
$d = one('SELECT title FROM documents WHERE id = ?', [$id]);
if (!$d) fail('Document not found', 404);
$file = store_upload();
$label = add_version($id, field('note', 500, false) ?: 'New version uploaded.', $file);   // older versions stay in history
out(['message' => "{$d['title']} is now $label"]);
