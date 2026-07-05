-- ============================================================================
-- 0004: tag uploaded documents with the gap template they satisfy, so a document
-- uploaded for one property (e.g. lender pre-approval, proof of funds) can be
-- reused to auto-resolve the same gap on the next property instead of re-uploading.
-- documents already has owner RLS ("own documents").
-- ============================================================================

alter table public.documents
  add column if not exists template_key text;   -- e.g. 'preapproval' | 'proof_of_funds' | 'proof_of_status'

create index if not exists documents_user_template_idx
  on public.documents (user_id, template_key);
