<?php
require_once __DIR__ . '/bootstrap.php';
$STATUSES = ['Planned', 'Visited', 'Follow-up', 'Closed'];

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    out([
        'logs' => all('SELECT o.id, o.person_name, o.client_id, c.name AS client_name, o.visit_date, o.status, o.notes, p.name AS product_name, co.name AS component_name
                       FROM outreach_logs o JOIN clients c ON c.id = o.client_id LEFT JOIN products p ON p.id = o.product_id LEFT JOIN components co ON co.id = o.component_id
                       ORDER BY o.visit_date DESC, o.id DESC'),
        'clients' => all('SELECT id, name FROM clients ORDER BY name'),
        'targets' => all("SELECT CONCAT('p:', id) AS v, name AS label FROM products
                          UNION ALL SELECT CONCAT('c:', c.id), CONCAT(p.name, ' · ', c.name) FROM components c JOIN products p ON p.id = c.product_id ORDER BY 2"),
        'statuses' => $STATUSES,
    ]);
}

guard_post();
if (field('action', 30) !== 'add_log') fail('Unknown action');
$cid = id_('client_id');
if (!one('SELECT id FROM clients WHERE id = ?', [$cid])) fail('Client not found', 404);
$status = field('status', 20);
if (!in_array($status, $STATUSES, true)) fail('Invalid status');
[$kind, $tid] = array_pad(explode(':', field('target', 20), 2), 2, '0');
$tid = (int)$tid; $pid = null; $comp = null;
if ($kind === 'p' && one('SELECT id FROM products WHERE id = ?', [$tid])) $pid = $tid;
elseif ($kind === 'c' && ($c = one('SELECT product_id FROM components WHERE id = ?', [$tid]))) { $comp = $tid; $pid = (int)$c['product_id']; }
else fail('Pick a product or component');
run('INSERT INTO outreach_logs (person_name, client_id, product_id, component_id, visit_date, status, notes) VALUES (?,?,?,?,?,?,?)',
    [field('person_name', 120), $cid, $pid, $comp, date_('visit_date'), $status, field('notes', 500, false)]);
out(['message' => 'Outreach logged']);
