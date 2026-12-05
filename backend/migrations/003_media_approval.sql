-- Migration 003: Approve existing pending photos belonging to already-approved sites
UPDATE media
SET status = 'approved'
WHERE parent_type = 'site'
  AND status = 'pending'
  AND parent_id IN (SELECT id FROM sites WHERE status = 'approved');
