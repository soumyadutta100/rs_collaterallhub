<?php
require_once __DIR__ . '/bootstrap.php';
$db = pdo();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_GET['docs'])) {   // every catalog document a client folder can link to / a new version can target
        out(['docs' => all("
            SELECT d.id, CONCAT(p.name, ' · Master Brochure') AS label FROM products p JOIN documents d ON d.id = p.master_document_id
            UNION ALL SELECT d.id, CONCAT(p.name, ' · ', c.name) FROM components c JOIN products p ON p.id = c.product_id JOIN documents d ON d.id = c.document_id
            UNION ALL SELECT d.id, CONCAT(p.name, ' · ', c.name, ' · ', s.name) FROM subcomponents s JOIN components c ON c.id = s.component_id JOIN products p ON p.id = c.product_id JOIN documents d ON d.id = s.document_id
            ORDER BY label")]);
    }
    if (isset($_GET['product'])) {
        $p = one('SELECT id, slug, name, orb, sort_order, master_document_id FROM products WHERE slug = ?', [(string)$_GET['product']]);
        if (!$p) fail('Product not found', 404);
        $master = one('SELECT ' . DOC_SQL . ' FROM documents d ' . DOC_JOIN . ' WHERE d.id = ?', [$p['master_document_id']]);
        $cs = all('SELECT c.id AS component_id, c.name, c.category, c.page_format, ' . DOC_SQL . ' FROM components c JOIN documents d ON d.id = c.document_id ' . DOC_JOIN . ' WHERE c.product_id = ? ORDER BY c.id', [$p['id']]);
        $subs = [];
        if ($cs) {
            $ids = array_column($cs, 'component_id');
            foreach (all('SELECT s.id AS subcomponent_id, s.component_id, s.name, ' . DOC_SQL . ' FROM subcomponents s JOIN documents d ON d.id = s.document_id ' . DOC_JOIN . ' WHERE s.component_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ') ORDER BY s.id', $ids) as $s) $subs[$s['component_id']][] = $s;
        }
        foreach ($cs as &$c) $c['subs'] = $subs[$c['component_id']] ?? [];
        out(['product' => $p, 'master' => $master, 'components' => $cs]);
    }
    out([
        'products' => all('SELECT p.id, p.slug, p.name, p.orb, p.sort_order, (SELECT COUNT(*) FROM components c WHERE c.product_id = p.id) AS components, ' . DOC_SQL . ' FROM products p JOIN documents d ON d.id = p.master_document_id ' . DOC_JOIN . ' ORDER BY p.sort_order'),
        'ppt' => one("SELECT " . DOC_SQL . " FROM documents d " . DOC_JOIN . " WHERE d.kind = 'company_ppt' LIMIT 1"),
        'user' => user(),
    ]);
}

guard_post();
switch (field('action', 30)) {
    case 'add_component':
        $pid = id_('product_id');
        if (!one('SELECT id FROM products WHERE id = ?', [$pid])) fail('Unknown product', 404);
        $name = field('name', 150); $cat = field('category', 80, false) ?: 'General'; $pf = field('page_format', 10);
        if (!in_array($pf, ['1-Page', '2-Page'], true)) fail('Invalid page format');
        $file = has_file() ? store_upload() : [null, $name . '.pdf', 0];   // no file = placeholder until a PDF is uploaded
        $db->beginTransaction();
        $doc = new_doc('component', $name);
        run('INSERT INTO components (product_id, document_id, name, category, page_format) VALUES (?,?,?,?,?)', [$pid, $doc, $name, $cat, $pf]);
        add_version($doc, 'Initial brochure release.', $file);
        $db->commit();
        out(['message' => 'Component added']);
    case 'rename_component':
        $cid = id_('component_id'); $name = field('name', 150);
        $c = one('SELECT document_id FROM components WHERE id = ?', [$cid]);
        if (!$c) fail('Component not found', 404);
        run('UPDATE components SET name = ? WHERE id = ?', [$name, $cid]);
        run('UPDATE documents SET title = ? WHERE id = ?', [$name, $c['document_id']]);
        out(['message' => 'Component renamed']);
    case 'add_subcomponent':
        $cid = id_('component_id'); $name = field('name', 150);
        if (!one('SELECT id FROM components WHERE id = ?', [$cid])) fail('Component not found', 404);
        $file = has_file() ? store_upload() : [null, $name . '.pdf', 0];
        $db->beginTransaction();
        $doc = new_doc('subcomponent', $name);
        run('INSERT INTO subcomponents (component_id, document_id, name) VALUES (?,?,?)', [$cid, $doc, $name]);
        add_version($doc, 'Initial release.', $file);
        $db->commit();
        out(['message' => 'Subcomponent added']);
    default: fail('Unknown action');
}
