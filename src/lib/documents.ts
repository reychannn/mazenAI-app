// Gap templates whose document is about the buyer (not the property), so it can be
// reused across properties — no need to re-upload for the next home.
export const REUSABLE_DOC_TEMPLATES = new Set<string>([
  'proof_of_status',
  'preapproval',
  'proof_of_funds',
])

// Friendly labels for uploaded documents (the Vault checklist).
export const DOC_LABELS: Record<string, string> = {
  proof_of_status: 'Proof of status',
  preapproval: 'Lender pre-approval',
  proof_of_funds: 'Proof of funds',
  flood_quote: 'Flood insurance quote',
  condo_docs: 'Condo documents',
}

export const docLabel = (templateKey?: string | null, kind?: string | null) =>
  (templateKey && DOC_LABELS[templateKey]) || kind || 'Document'
