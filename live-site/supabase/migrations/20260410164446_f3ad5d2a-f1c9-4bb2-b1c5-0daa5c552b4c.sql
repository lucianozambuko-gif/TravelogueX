
-- Delete non-admin auth users
DELETE FROM auth.users WHERE id IN (
  '6756a7c0-7b6c-4de7-9c49-a4a0d4d9ae3b',
  'fd540ce7-8ab7-4d68-8244-ddfde9a4fa81',
  'f22a8336-7805-4920-9ab4-d070f282bcc8',
  '4f8a88b8-8d27-4bfa-a839-5f86aaed99b8'
);
