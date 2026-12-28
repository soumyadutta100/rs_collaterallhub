<?php
require_once __DIR__ . '/bootstrap.php';
$db = pdo();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (!isset($_GET['id'])) {
        out(['clients' => all('SELECT c.id, c.name, (SELECT MAX(visit_date) FROM client_visits WHERE client_id = c.id) AS last_date FROM clients c ORDER BY c.name')]);
    }
    $id = id_('id');
    $client = one('SELECT id, name FROM clients WHERE id = ?', [$id]);
    if (!$client) fail('Client not found', 404);
    // Linked items point at the catalog document, so they always show its latest version (no copies).
    $items = all("SELECT i.id AS item_id, i.item_type, i.status, vis.visit_date, " . DOC_SQL . ",
        (SELECT p.slug FROM products p WHERE p.master_document_id = d.id
         UNION SELECT p.slug FROM components c JOIN products p ON p.id = c.product_id WHERE c.document_id = d.id
         UNION SELECT p.slug FROM subcomponents s JOIN components c ON c.id = s.component_id JOIN products p ON p.id = c.product_id WHERE s.document_id = d.id LIMIT 1) AS product_slug
        FROM client_visit_items i JOIN client_visits vis ON vis.id = i.visit_id JOIN documents d ON d.id = i.document_id " . DOC_JOIN . "
        WHERE vis.client_id = ? ORDER BY vis.visit_date DESC, i.id DESC", [$id]);
    foreach ($items as $k => $r) $items[$k]['linked'] = in_array($r['kind'], ['master', 'component', 'subcomponent'], true);
    out(['client' => $client, 'items' => $items]);
}

guard_post();
switch (field('action', 30)) {
    case 'new_client':
        $name = field('name', 150);
        if (one('SELECT id FROM clients WHERE name = ?', [$name])) fail('A client with that name already exists.', 409);
        run('INSERT INTO clients (name) VALUES (?)', [$name]);
        out(['message' => 'Client folder created', 'id' => (int)$db->lastInsertId()]);
    case 'add_item':
        $cid = id_('client_id'); $date = date_('visit_date'); $type = field('item_type', 20); $mode = field('mode', 10);
        if (!one('SELECT id FROM clients WHERE id = ?', [$cid])) fail('Client not found', 404);
        if (!in_array($type, ['brochure', 'presentation'], true) || !in_array($mode, ['link', 'upload'], true)) fail('Invalid request');
        $file = $mode === 'upload' ? store_upload() : null;
        $db->beginTransaction();
        $v = one('SELECT id FROM client_visits WHERE client_id = ? AND visit_date = ?', [$cid, $date]);   // get or create the date entry
        if ($v) $vid = (int)$v['id']; else { run('INSERT INTO client_visits (client_id, visit_date) VALUES (?,?)', [$cid, $date]); $vid = (int)$db->lastInsertId(); }
        if ($mode === 'link') {
            if ($type !== 'brochure') fail('Only brochures can be linked.');
            $doc = id_('document_id');
            if (!one("SELECT id FROM documents WHERE id = ? AND kind IN ('master','component','subcomponent')", [$doc])) fail('Pick a catalog brochure.', 404);
            $status = 'Shared';
        } else {
            $doc = new_doc($type === 'presentation' ? 'client_presentation' : 'client_custom', field('title', 200));
            add_version($doc, 'Added to client folder.', $file);
            $status = $type === 'presentation' ? (field('status', 20, false) === 'Draft' ? 'Draft' : 'Presented') : 'Shared';
        }
        try { run('INSERT INTO client_visit_items (visit_id, item_type, document_id, status) VALUES (?,?,?,?)', [$vid, $type, $doc, $status]); }
        catch (PDOException $e) { $db->rollBack(); fail('That brochure is already linked on this date.', 409); }
        $db->commit();
        out(['message' => $mode === 'link' ? 'Linked without copying the file' : 'Saved to client folder']);
    default: fail('Unknown action');
}
