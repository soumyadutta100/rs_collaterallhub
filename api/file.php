<?php
// Streams a stored version for preview (inline) or download (?dl=1). Files are never served directly from /uploads.
require_once __DIR__ . '/bootstrap.php';
$v = one('SELECT v.file_path, v.original_name, d.title FROM document_versions v JOIN documents d ON d.id = v.document_id WHERE v.id = ?', [id_('v')]);
if (!$v) fail('File not found', 404);
$disp = isset($_GET['dl']) ? 'attachment' : 'inline';

function sample_pdf(string $t): string {   // placeholder for seed data that has no uploaded file yet
    $t = preg_replace('/[^A-Za-z0-9 ._-]/', '', $t);
    $s = "BT /F1 22 Tf 60 740 Td ($t) Tj 0 -30 Td /F1 12 Tf (Placeholder file - upload the real document to replace it.) Tj ET";
    $o = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>",
          "<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>",
          "<</Length " . strlen($s) . ">>stream\n$s\nendstream", "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"];
    $pdf = "%PDF-1.4\n"; $off = [];
    foreach ($o as $i => $b) { $off[] = strlen($pdf); $pdf .= ($i + 1) . " 0 obj\n$b\nendobj\n"; }
    $x = strlen($pdf); $n = count($o) + 1;
    $pdf .= "xref\n0 $n\n0000000000 65535 f \n";
    foreach ($off as $f) $pdf .= sprintf("%010d 00000 n \n", $f);
    return $pdf . "trailer<</Size $n/Root 1 0 R>>\nstartxref\n$x\n%%EOF";
}

header_remove('Content-Type');
if ($v['file_path'] === null) {
    $body = sample_pdf($v['title']);
    header('Content-Type: application/pdf');
    header("Content-Disposition: $disp; filename=\"placeholder.pdf\"");
    header('Content-Length: ' . strlen($body));
    echo $body; exit;
}
$base = realpath($CFG['upload_dir']);
$path = realpath($base . '/' . $v['file_path']);
if (!$path || !str_starts_with($path, $base . DIRECTORY_SEPARATOR) || !is_file($path)) fail('File is missing on disk', 404);
$ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
$types = ['pdf' => 'application/pdf', 'ppt' => 'application/vnd.ms-powerpoint', 'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation'];
$safe = preg_replace('/[^A-Za-z0-9._ -]/', '_', $v['original_name']);
header('Content-Type: ' . ($types[$ext] ?? 'application/octet-stream'));
header("Content-Disposition: $disp; filename=\"$safe\"");
header('Content-Length: ' . filesize($path));
readfile($path);
