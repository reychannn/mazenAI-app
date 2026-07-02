-- ============================================================================
-- Seed / reference data (read-only to users): experts + cost-transparency
-- services. Hand-authored, realistic Miami-Dade values. Idempotent.
-- Gap templates and analysis-factor templates live in code
-- (src/lib/analysis.ts) since they encode deterministic rules.
-- ============================================================================
delete from public.experts;
delete from public.services;

-- ---------- Experts (the handoff surface) -----------------------------------
insert into public.experts (role, name, firm, rating, reviews, verified, avail, cost, response, county, blurb, sort) values
  ('lender',           'Marisol Requena', 'Biscayne Bay Mortgage',        4.9, 214, true, 'This week',    'No lender fee',            '~2h',  'Miami-Dade', 'Foreign-national & ITIN specialist. Works DSCR and non-QM programs for visa-holder buyers.', 1),
  ('lender',           'David Okonkwo',    'Coral Gables Lending Group',   4.7, 168, true, 'This week',    'No lender fee',            '~4h',  'Miami-Dade', 'Conventional, FHA and jumbo. First-time buyer down-payment-assistance matching.', 2),
  ('attorney',         'Elena Marchetti',  'Marchetti Title & Closing PA', 4.9, 301, true, 'Next 3 days',  '$450 flat review',         '~1 day','Miami-Dade', 'Florida real-estate attorney. Foreign-buyer structuring, FIRPTA, SB 264 review.', 1),
  ('attorney',         'Raj Patel',        'Brickell Legal Partners',      4.8, 142, true, 'Next 3 days',  '$400/hr',                  '~1 day','Miami-Dade', 'Condominium law, SB 4-D milestone-inspection and reserve-study review.', 2),
  ('insurance',        'Carla Nunez',      'Sunshine Coast Insurance',     4.8, 187, true, 'This week',    'Free quote',               '~3h',  'Miami-Dade', 'Flood + wind specialist. Citizens routing and wind-mitigation discount capture.', 1),
  ('insurance',        'Tom Bradley',      'Everglades Insurance Advisors',4.6,  98, true, 'This week',    'Free quote',               '~5h',  'Miami-Dade', 'Homeowners, flood and condo HO-6 policies for high-rise units.', 2),
  ('title',            'Sofia Alvarez',    'Magic City Title',             4.9, 256, true, 'On demand',    'Per closing',              '~2h',  'Miami-Dade', 'Title search, gap coverage, wire-fraud-safe closing coordination.', 1),
  ('inspector',        'Greg Feldman',     'ClearView Inspections',        4.7, 133, true, 'Next 3 days',  '$375–$500',                '~6h',  'Miami-Dade', 'Condo and single-family inspections; commonly-missed-defect checklist.', 1),
  ('agent',            'Yvette Charles',   'Bayfront Realty',              4.9, 289, true, 'This week',    'Std. commission',          '~2h',  'Miami-Dade', 'Licensed buyer''s agent. Prepares and submits the offer packet.', 1),
  ('closing_attorney', 'Elena Marchetti',  'Marchetti Title & Closing PA', 4.9, 301, true, 'On demand',   'Per closing',              '~1 day','Miami-Dade', 'Conducts the closing and records the deed with the Clerk of Court.', 1);

-- ---------- Cost-transparency services (illustrative) -----------------------
insert into public.services (key, bucket, title, detail, price, free, sort) values
  ('property_intel',   'data',         'Property intelligence report', 'Live parcel, flood zone, HOA and risk flags.',        0,     true,  1),
  ('flood_determ',     'data',         'FEMA flood determination',     'Zone, SFHA status and base flood elevation.',          0,     true,  2),
  ('readiness_packet', 'platform',     'Readiness packet assembly',    'Assembles your file for every professional.',          0,     true,  3),
  ('attorney_review',  'professional', 'Attorney contract review',     'Licensed FL real-estate attorney.',                    450,   false, 4),
  ('home_inspection',  'professional', 'Home inspection',              'Licensed inspector, full report.',                     450,   false, 5),
  ('title_closing',    'professional', 'Title & closing',              'Search, insurance and settlement.',                    1800,  false, 6),
  ('insurance_binder', 'professional', 'Insurance binder',             'Homeowners + flood for closing.',                      3200,  false, 7),
  ('platform_activation','platform',   'Platform activation',          'Unlocks professional matching & activation.',          0,     true,  8);
