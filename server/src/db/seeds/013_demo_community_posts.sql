-- 013_demo_community_posts.sql
-- Demo community posts for dev & preview across roles:
--   - Admin announcement (pinned notice)
--   - Customer review (verified purchase with rating & tip)
--   - Supplier update (restock & wholesale price tiers)
--   - Explooro partner idea (style steps & tags)
--   - Customer idea / tip (product care guide)
-- Includes likes, comments, and an open report for the moderation queue.
-- Idempotent: every INSERT uses ON CONFLICT DO NOTHING.

INSERT INTO community_posts (
  ref, author_id, author_role, post_type, kind, product_id, order_item_id,
  title, body, details, audience, is_pinned, status, like_count, created_at
)
SELECT
  x.ref,
  u.id,
  x.author_role,
  x.post_type,
  x.kind,
  x.product_id,
  oi.id,
  x.title,
  x.body,
  x.details::jsonb,
  x.audience,
  x.is_pinned,
  'PUBLISHED',
  x.like_count,
  now() - (x.hours_ago || ' hours')::interval
FROM (VALUES
  ('POST-DEMO-COMM-0001', '+8801700000002', 'admin',    'ANNOUNCEMENT', 'ANNOUNCEMENT',
   NULL::int, NULL::text,
   'Eid delivery cut-off dates',
   'Orders placed before 20 Oct reach Dhaka by 24 Oct. Allow 2 extra days outside Dhaka.',
   '{}',
   'EVERYONE', true, 3, 30),

  ('POST-DEMO-COMM-0002', '+8801700000007', 'customer', 'REVIEW',       'REVIEW',
   1, 'SUB-DEMO-0001-1',
   NULL, NULL,
   '{"rating": 4, "quality": 4, "value": 3, "delivery": 5, "liked": "Soft fabric, clean stitching, true to size.", "could_improve": "Colour is a little lighter than the photo.", "tip": "Wash cold and dry in shade to keep the colour."}',
   'EVERYONE', false, 2, 2),

  ('POST-DEMO-COMM-0003', '+8801700000005', 'supplier', 'UPDATE',       'RESTOCK',
   1, NULL,
   NULL,
   'Back in stock in sizes M to XXL. New packaging keeps the fold crisp.',
   '{"stock": 500, "min_order": 10, "wholesale_price": 780, "best_price": 700, "ships_from": "20 Oct", "tiers": [{"min_qty": 10, "price": 780}, {"min_qty": 50, "price": 740}, {"min_qty": 200, "price": 700}]}',
   'SHOP_PARTNERS', false, 1, 5),

  ('POST-DEMO-COMM-0004', '+8801700000006', 'saler',    'IDEA',         'CREATIVE_IDEA',
   1, NULL,
   '3 ways to style a panjabi beyond Eid',
   NULL,
   '{"steps": ["Pair with white pajama and loafers for the day", "Layer a black vest for evening events", "Wear with jeans for a relaxed Friday look"], "tags": ["eid", "styling"]}',
   'EVERYONE', false, 4, 24),

  ('POST-DEMO-COMM-0005', '+8801700000007', 'customer', 'IDEA',         'USABILITY_TIP',
   5, NULL,
   'How to care for your Handloom Jamdani',
   NULL,
   '{"steps": ["Dry clean for first 2 washes", "Use padded hanger to avoid creases", "Store in muslin cloth bags"], "tags": ["saree", "jamdani", "care"]}',
   'EVERYONE', false, 2, 12)
) AS x(ref, author_phone, author_role, post_type, kind, product_id, sub_order_ref, title, body, details, audience, is_pinned, like_count, hours_ago)
JOIN users u ON u.phone = x.author_phone
LEFT JOIN sub_orders so ON so.ref = x.sub_order_ref
LEFT JOIN order_items oi ON oi.sub_order_id = so.id AND oi.product_id = x.product_id
ON CONFLICT (ref) DO NOTHING;

-- Likes matching the invariant: like_count equals rows in community_post_likes
INSERT INTO community_post_likes (post_id, user_id, created_at)
SELECT p.id, u.id, now() - interval '1 hour'
FROM (VALUES
  ('POST-DEMO-COMM-0001', '+8801700000005'),
  ('POST-DEMO-COMM-0001', '+8801700000006'),
  ('POST-DEMO-COMM-0001', '+8801700000007'),
  ('POST-DEMO-COMM-0002', '+8801700000005'),
  ('POST-DEMO-COMM-0002', '+8801700000006'),
  ('POST-DEMO-COMM-0003', '+8801700000006'),
  ('POST-DEMO-COMM-0004', '+8801700000002'),
  ('POST-DEMO-COMM-0004', '+8801700000005'),
  ('POST-DEMO-COMM-0004', '+8801700000006'),
  ('POST-DEMO-COMM-0004', '+8801700000007'),
  ('POST-DEMO-COMM-0005', '+8801700000002'),
  ('POST-DEMO-COMM-0005', '+8801700000006')
) AS x(post_ref, user_phone)
JOIN community_posts p ON p.ref = x.post_ref
JOIN users u ON u.phone = x.user_phone
ON CONFLICT (post_id, user_id) DO NOTHING;

-- Demo comments
INSERT INTO community_post_comments (post_id, author_id, body, status, created_at)
SELECT p.id, u.id, x.body, 'PUBLISHED', now() - (x.hours_ago || ' hours')::interval
FROM (VALUES
  ('POST-DEMO-COMM-0003', '+8801700000006', 'Do you have size XL in navy?', 4),
  ('POST-DEMO-COMM-0003', '+8801700000005', 'Yes, 200 in stock. Ships from 20 Oct.', 3),
  ('POST-DEMO-COMM-0002', '+8801700000006', 'Thank you for the detailed feedback!', 1),
  ('POST-DEMO-COMM-0004', '+8801700000007', 'Loved the Friday look tip with jeans!', 8)
) AS x(post_ref, author_phone, body, hours_ago)
JOIN community_posts p ON p.ref = x.post_ref
JOIN users u ON u.phone = x.author_phone
WHERE NOT EXISTS (
  SELECT 1 FROM community_post_comments c WHERE c.post_id = p.id AND c.author_id = u.id AND c.body = x.body
);

-- Demo report for the moderation queue at /admin/community
INSERT INTO community_post_reports (post_id, reporter_id, reason, note, status, created_at)
SELECT p.id, u.id, 'MISLEADING', 'Checking if the stock quantity is updated.', 'OPEN', now() - interval '2 hours'
FROM community_posts p
CROSS JOIN users u
WHERE p.ref = 'POST-DEMO-COMM-0003'
  AND u.phone = '+8801700000007'
ON CONFLICT (post_id, reporter_id) DO NOTHING;
