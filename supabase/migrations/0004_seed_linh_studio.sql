-- 0004_seed_linh_studio.sql
-- LINH STUDIO — Initial Official Seed Data (12 products, 4 categories, 72 variants, Size Chart, 2 coupons, 1 demo returning customer)
-- Re-runnable safely via ON CONFLICT DO NOTHING.

-- 1. Store Settings (Official Demo VietQR & Shipping 30k / Freeship 499k)
INSERT INTO public.store_settings (
  id, store_name, bank_name, bank_bin, bank_account_no, bank_account_name,
  is_demo_bank, shipping_fee_vnd, free_shipping_threshold_vnd
) VALUES (
  1, 'LINH STUDIO', 'MB Bank', '970422', '0988123456', 'LINH STUDIO',
  TRUE, 30000, 499000
) ON CONFLICT (id) DO UPDATE SET
  shipping_fee_vnd = 30000,
  free_shipping_threshold_vnd = 499000;

-- 2. Official Size Chart
INSERT INTO public.size_charts (size, height_range, weight_range, bust_range, waist_range, hip_range, sort_order) VALUES
  ('S', '150–158 cm', '42–48 kg', '80–84 cm', '62–66 cm', '86–90 cm', 1),
  ('M', '155–165 cm', '49–55 kg', '85–89 cm', '67–71 cm', '91–95 cm', 2),
  ('L', '160–170 cm', '56–62 kg', '90–95 cm', '72–77 cm', '96–101 cm', 3)
ON CONFLICT (size) DO NOTHING;

-- 3. Four Categories
INSERT INTO public.categories (slug, name, sort_order) VALUES
  ('vay-dam', 'Váy/Đầm', 1),
  ('ao', 'Áo', 2),
  ('chan-vay', 'Chân váy', 3),
  ('set-bo', 'Set bộ', 4)
ON CONFLICT (slug) DO NOTHING;

-- 4. Twelve Products + 72 Variants + Images
DO $$
DECLARE
  v_cat_vay UUID;
  v_cat_ao UUID;
  v_cat_chanvay UUID;
  v_cat_set UUID;
  v_pid UUID;
BEGIN
  SELECT id INTO v_cat_vay FROM public.categories WHERE slug = 'vay-dam';
  SELECT id INTO v_cat_ao FROM public.categories WHERE slug = 'ao';
  SELECT id INTO v_cat_chanvay FROM public.categories WHERE slug = 'chan-vay';
  SELECT id INTO v_cat_set FROM public.categories WHERE slug = 'set-bo';

  -- Product 1 (Váy/Đầm): Đầm Midi Lụa Cổ Vuông — HAS Đen Size M stock=1 (last-item concurrency test) & Kem Size L stock=0 (out-of-stock lock test)
  INSERT INTO public.products (category_id, code, slug, name, material_desc, description, price_vnd)
  VALUES (v_cat_vay, 'LS-VD01', 'dam-midi-lua-co-vuong', 'Đầm Midi Lụa Cổ Vuông',
    'Lụa tằm pha thoáng mát, ít nhăn, có lớp lót habutai mềm mịn.',
    'Thiết kế cổ vuông tôn xương quai xanh kết hợp chiết eo nhẹ giúp dáng người thanh thoát, phù hợp dạo phố lẫn tiệc nhẹ.', 580000)
  ON CONFLICT (code) DO NOTHING;
  SELECT id INTO v_pid FROM public.products WHERE code = 'LS-VD01';
  INSERT INTO public.product_variants (product_id, sku, color_name, color_hex, size, physical_stock) VALUES
    (v_pid, 'LS-VD01-DEN-S', 'Đen', '#1C1917', 'S', 4),
    (v_pid, 'LS-VD01-DEN-M', 'Đen', '#1C1917', 'M', 1), -- Last item for concurrency test!
    (v_pid, 'LS-VD01-DEN-L', 'Đen', '#1C1917', 'L', 3),
    (v_pid, 'LS-VD01-KEM-S', 'Kem', '#EFE8DC', 'S', 5),
    (v_pid, 'LS-VD01-KEM-M', 'Kem', '#EFE8DC', 'M', 4),
    (v_pid, 'LS-VD01-KEM-L', 'Kem', '#EFE8DC', 'L', 0)  -- Out of stock lock test!
  ON CONFLICT (sku) DO NOTHING;
  INSERT INTO public.product_images (product_id, color_name, image_url, is_primary, sort_order)
  SELECT v_pid, NULL, '/images/products/ls-vd01.jpg', TRUE, 1
  WHERE NOT EXISTS (SELECT 1 FROM public.product_images WHERE product_id = v_pid);

  -- Product 2 (Váy/Đầm): Đầm Linen Dáng Suông Thắt Eo
  INSERT INTO public.products (category_id, code, slug, name, material_desc, description, price_vnd)
  VALUES (v_cat_vay, 'LS-VD02', 'dam-linen-dang-suong-that-eo', 'Đầm Linen Dáng Suông Thắt Eo',
    'Linen tưng cao cấp đã xử lý co rút, thấm hút mồ hôi tốt.',
    'Phom suông tự nhiên đi kèm đai vải rời giúp linh hoạt biến tấu hai kiểu mặc công sở hoặc cuối tuần.', 498000)
  ON CONFLICT (code) DO NOTHING;
  SELECT id INTO v_pid FROM public.products WHERE code = 'LS-VD02';
  INSERT INTO public.product_variants (product_id, sku, color_name, color_hex, size, physical_stock) VALUES
    (v_pid, 'LS-VD02-BE-S', 'Be cát', '#D6C7B2', 'S', 6),
    (v_pid, 'LS-VD02-BE-M', 'Be cát', '#D6C7B2', 'M', 8),
    (v_pid, 'LS-VD02-BE-L', 'Be cát', '#D6C7B2', 'L', 4),
    (v_pid, 'LS-VD02-NAU-S', 'Nâu cacao', '#6B4F3B', 'S', 5),
    (v_pid, 'LS-VD02-NAU-M', 'Nâu cacao', '#6B4F3B', 'M', 5),
    (v_pid, 'LS-VD02-NAU-L', 'Nâu cacao', '#6B4F3B', 'L', 3)
  ON CONFLICT (sku) DO NOTHING;
  INSERT INTO public.product_images (product_id, color_name, image_url, is_primary, sort_order)
  SELECT v_pid, NULL, '/images/products/ls-vd02.jpg', TRUE, 1
  WHERE NOT EXISTS (SELECT 1 FROM public.product_images WHERE product_id = v_pid);

  -- Product 3 (Váy/Đầm): Đầm Xếp Ly Tay Bồng Thanh Lịch
  INSERT INTO public.products (category_id, code, slug, name, material_desc, description, price_vnd)
  VALUES (v_cat_vay, 'LS-VD03', 'dam-xep-ly-tay-bong-thanh-lich', 'Đầm Xếp Ly Tay Bồng Thanh Lịch',
    'Voan tơ mịn rũ nhẹ, lớp lót cotton mát da.',
    'Chân váy xếp ly mảnh chuyển động mềm mại theo từng bước đi, tay bồng nhẹ che khuyết điểm bắp tay tinh tế.', 640000)
  ON CONFLICT (code) DO NOTHING;
  SELECT id INTO v_pid FROM public.products WHERE code = 'LS-VD03';
  INSERT INTO public.product_variants (product_id, sku, color_name, color_hex, size, physical_stock) VALUES
    (v_pid, 'LS-VD03-TRANG-S', 'Trắng ngà', '#F5F2EB', 'S', 5),
    (v_pid, 'LS-VD03-TRANG-M', 'Trắng ngà', '#F5F2EB', 'M', 6),
    (v_pid, 'LS-VD03-TRANG-L', 'Trắng ngà', '#F5F2EB', 'L', 3),
    (v_pid, 'LS-VD03-XANH-S', 'Xanh olive', '#7A846B', 'S', 4),
    (v_pid, 'LS-VD03-XANH-M', 'Xanh olive', '#7A846B', 'M', 5),
    (v_pid, 'LS-VD03-XANH-L', 'Xanh olive', '#7A846B', 'L', 2)
  ON CONFLICT (sku) DO NOTHING;
  INSERT INTO public.product_images (product_id, color_name, image_url, is_primary, sort_order)
  SELECT v_pid, NULL, '/images/products/ls-vd03.jpg', TRUE, 1
  WHERE NOT EXISTS (SELECT 1 FROM public.product_images WHERE product_id = v_pid);

  -- Product 4 (Áo): Áo Sơ Mi Tơ Lụa Cổ Đức
  INSERT INTO public.products (category_id, code, slug, name, material_desc, description, price_vnd)
  VALUES (v_cat_ao, 'LS-AO01', 'ao-so-mi-to-lua-co-duc', 'Áo Sơ Mi Tơ Lụa Cổ Đức',
    'Tơ lụa ánh mờ sang trọng, bề mặt mềm rũ tự nhiên.',
    'Phom sơ mi tối giản dễ phối cùng quần âu hoặc chân váy chữ A, khuy ngọc trai đồng màu tinh tế.', 390000)
  ON CONFLICT (code) DO NOTHING;
  SELECT id INTO v_pid FROM public.products WHERE code = 'LS-AO01';
  INSERT INTO public.product_variants (product_id, sku, color_name, color_hex, size, physical_stock) VALUES
    (v_pid, 'LS-AO01-KEM-S', 'Kem sữa', '#F3ECE0', 'S', 10),
    (v_pid, 'LS-AO01-KEM-M', 'Kem sữa', '#F3ECE0', 'M', 12),
    (v_pid, 'LS-AO01-KEM-L', 'Kem sữa', '#F3ECE0', 'L', 7),
    (v_pid, 'LS-AO01-NAU-S', 'Nâu champagne', '#9A7B56', 'S', 6),
    (v_pid, 'LS-AO01-NAU-M', 'Nâu champagne', '#9A7B56', 'M', 8),
    (v_pid, 'LS-AO01-NAU-L', 'Nâu champagne', '#9A7B56', 'L', 4)
  ON CONFLICT (sku) DO NOTHING;
  INSERT INTO public.product_images (product_id, color_name, image_url, is_primary, sort_order)
  SELECT v_pid, NULL, '/images/products/ls-ao01.jpg', TRUE, 1
  WHERE NOT EXISTS (SELECT 1 FROM public.product_images WHERE product_id = v_pid);

  -- Product 5 (Áo): Áo Blouse Cổ Nơ Tay Lỡ
  INSERT INTO public.products (category_id, code, slug, name, material_desc, description, price_vnd)
  VALUES (v_cat_ao, 'LS-AO02', 'ao-blouse-co-no-tay-lo', 'Áo Blouse Cổ Nơ Tay Lỡ',
    'Chiffon lụa hai lớp kín đáo, nhẹ thoáng.',
    'Điểm nhấn dây nơ mảnh ở cổ tạo vẻ nữ tính hiện đại, dễ dàng diện từ văn phòng tới buổi hẹn tối.', 360000)
  ON CONFLICT (code) DO NOTHING;
  SELECT id INTO v_pid FROM public.products WHERE code = 'LS-AO02';
  INSERT INTO public.product_variants (product_id, sku, color_name, color_hex, size, physical_stock) VALUES
    (v_pid, 'LS-AO02-TRANG-S', 'Trắng tinh', '#FFFFFF', 'S', 8),
    (v_pid, 'LS-AO02-TRANG-M', 'Trắng tinh', '#FFFFFF', 'M', 9),
    (v_pid, 'LS-AO02-TRANG-L', 'Trắng tinh', '#FFFFFF', 'L', 5),
    (v_pid, 'LS-AO02-HONG-S', 'Hồng phấn', '#E5C6C3', 'S', 6),
    (v_pid, 'LS-AO02-HONG-M', 'Hồng phấn', '#E5C6C3', 'M', 7),
    (v_pid, 'LS-AO02-HONG-L', 'Hồng phấn', '#E5C6C3', 'L', 3)
  ON CONFLICT (sku) DO NOTHING;
  INSERT INTO public.product_images (product_id, color_name, image_url, is_primary, sort_order)
  SELECT v_pid, NULL, '/images/products/ls-ao02.jpg', TRUE, 1
  WHERE NOT EXISTS (SELECT 1 FROM public.product_images WHERE product_id = v_pid);

  -- Product 6 (Áo): Áo Len Dệt Kim Cổ Tròn
  INSERT INTO public.products (category_id, code, slug, name, material_desc, description, price_vnd)
  VALUES (v_cat_ao, 'LS-AO03', 'ao-len-det-kim-co-tron', 'Áo Len Dệt Kim Cổ Tròn',
    'Sợi viscose dệt kim mảnh, mềm mịn không gây ngứa.',
    'Áo dệt kim ôm nhẹ tôn dáng, độ dày vừa phải thích hợp thời tiết giao mùa và môi trường máy lạnh.', 320000)
  ON CONFLICT (code) DO NOTHING;
  SELECT id INTO v_pid FROM public.products WHERE code = 'LS-AO03';
  INSERT INTO public.product_variants (product_id, sku, color_name, color_hex, size, physical_stock) VALUES
    (v_pid, 'LS-AO03-DEN-S', 'Đen', '#1C1917', 'S', 9),
    (v_pid, 'LS-AO03-DEN-M', 'Đen', '#1C1917', 'M', 10),
    (v_pid, 'LS-AO03-DEN-L', 'Đen', '#1C1917', 'L', 6),
    (v_pid, 'LS-AO03-BE-S', 'Be nhạt', '#E4DACB', 'S', 8),
    (v_pid, 'LS-AO03-BE-M', 'Be nhạt', '#E4DACB', 'M', 8),
    (v_pid, 'LS-AO03-BE-L', 'Be nhạt', '#E4DACB', 'L', 5)
  ON CONFLICT (sku) DO NOTHING;
  INSERT INTO public.product_images (product_id, color_name, image_url, is_primary, sort_order)
  SELECT v_pid, NULL, '/images/products/ls-ao03.jpg', TRUE, 1
  WHERE NOT EXISTS (SELECT 1 FROM public.product_images WHERE product_id = v_pid);

  -- Product 7 (Chân váy): Chân Váy Midi Chữ A Lưng Cao (Exact 499k for freeship boundary test!)
  INSERT INTO public.products (category_id, code, slug, name, material_desc, description, price_vnd)
  VALUES (v_cat_chanvay, 'LS-CV01', 'chan-vay-midi-chu-a-lung-cao', 'Chân Váy Midi Chữ A Lưng Cao',
    'Tuysi đứng phom cao cấp, có túi sườn tiện lợi.',
    'Cạp cao tôn vòng eo kết hợp đường cắt chữ A mềm mại giúp kéo dài đôi chân một cách tự nhiên.', 499000)
  ON CONFLICT (code) DO NOTHING;
  SELECT id INTO v_pid FROM public.products WHERE code = 'LS-CV01';
  INSERT INTO public.product_variants (product_id, sku, color_name, color_hex, size, physical_stock) VALUES
    (v_pid, 'LS-CV01-DEN-S', 'Đen', '#1C1917', 'S', 7),
    (v_pid, 'LS-CV01-DEN-M', 'Đen', '#1C1917', 'M', 9),
    (v_pid, 'LS-CV01-DEN-L', 'Đen', '#1C1917', 'L', 5),
    (v_pid, 'LS-CV01-KEM-S', 'Kem cát', '#E6DEC8', 'S', 6),
    (v_pid, 'LS-CV01-KEM-M', 'Kem cát', '#E6DEC8', 'M', 7),
    (v_pid, 'LS-CV01-KEM-L', 'Kem cát', '#E6DEC8', 'L', 4)
  ON CONFLICT (sku) DO NOTHING;
  INSERT INTO public.product_images (product_id, color_name, image_url, is_primary, sort_order)
  SELECT v_pid, NULL, '/images/products/ls-cv01.jpg', TRUE, 1
  WHERE NOT EXISTS (SELECT 1 FROM public.product_images WHERE product_id = v_pid);

  -- Product 8 (Chân váy): Chân Váy Lụa Dáng Suông Satin
  INSERT INTO public.products (category_id, code, slug, name, material_desc, description, price_vnd)
  VALUES (v_cat_chanvay, 'LS-CV02', 'chan-vay-lua-dang-suong-satin', 'Chân Váy Lụa Dáng Suông Satin',
    'Lụa satin ánh ngọc trai, cắt canh xéo ôm rũ tự nhiên.',
    'Chân váy satin tối giản mang hơi thở hiện đại, cạp chun ẩn sau lưng tạo cảm giác thoải mái cả ngày.', 420000)
  ON CONFLICT (code) DO NOTHING;
  SELECT id INTO v_pid FROM public.products WHERE code = 'LS-CV02';
  INSERT INTO public.product_variants (product_id, sku, color_name, color_hex, size, physical_stock) VALUES
    (v_pid, 'LS-CV02-CHAMP-S', 'Champagne', '#C8B092', 'S', 6),
    (v_pid, 'LS-CV02-CHAMP-M', 'Champagne', '#C8B092', 'M', 8),
    (v_pid, 'LS-CV02-CHAMP-L', 'Champagne', '#C8B092', 'L', 4),
    (v_pid, 'LS-CV02-DEN-S', 'Đen', '#1C1917', 'S', 5),
    (v_pid, 'LS-CV02-DEN-M', 'Đen', '#1C1917', 'M', 6),
    (v_pid, 'LS-CV02-DEN-L', 'Đen', '#1C1917', 'L', 4)
  ON CONFLICT (sku) DO NOTHING;
  INSERT INTO public.product_images (product_id, color_name, image_url, is_primary, sort_order)
  SELECT v_pid, NULL, '/images/products/ls-cv02.jpg', TRUE, 1
  WHERE NOT EXISTS (SELECT 1 FROM public.product_images WHERE product_id = v_pid);

  -- Product 9 (Chân váy): Chân Váy Xếp Ly Ngắn Trẻ Trung
  INSERT INTO public.products (category_id, code, slug, name, material_desc, description, price_vnd)
  VALUES (v_cat_chanvay, 'LS-CV03', 'chan-vay-xep-ly-ngan-tre-trung', 'Chân Váy Xếp Ly Ngắn Trẻ Trung',
    'Vải kaki lụa giữ nếp ly tốt, tích hợp quần bảo hộ bên trong.',
    'Dáng váy xếp ly trẻ trung, năng động, dễ phối cùng áo sơ mi hoặc áo len dệt kim.', 350000)
  ON CONFLICT (code) DO NOTHING;
  SELECT id INTO v_pid FROM public.products WHERE code = 'LS-CV03';
  INSERT INTO public.product_variants (product_id, sku, color_name, color_hex, size, physical_stock) VALUES
    (v_pid, 'LS-CV03-XAM-S', 'Xám chì', '#5A5856', 'S', 7),
    (v_pid, 'LS-CV03-XAM-M', 'Xám chì', '#5A5856', 'M', 8),
    (v_pid, 'LS-CV03-XAM-L', 'Xám chì', '#5A5856', 'L', 4),
    (v_pid, 'LS-CV03-BE-S', 'Be kem', '#DDD2C0', 'S', 6),
    (v_pid, 'LS-CV03-BE-M', 'Be kem', '#DDD2C0', 'M', 7),
    (v_pid, 'LS-CV03-BE-L', 'Be kem', '#DDD2C0', 'L', 3)
  ON CONFLICT (sku) DO NOTHING;
  INSERT INTO public.product_images (product_id, color_name, image_url, is_primary, sort_order)
  SELECT v_pid, NULL, '/images/products/ls-cv03.jpg', TRUE, 1
  WHERE NOT EXISTS (SELECT 1 FROM public.product_images WHERE product_id = v_pid);

  -- Product 10 (Set bộ): Set Vest Gile & Quần Ống Suông
  INSERT INTO public.products (category_id, code, slug, name, material_desc, description, price_vnd)
  VALUES (v_cat_set, 'LS-SB01', 'set-vest-gile-quan-ong-suong', 'Set Vest Gile & Quần Ống Suông',
    'Vải wool pha nhẹ đứng dáng, lót lụa mịn.',
    'Bộ đôi áo gile chiết eo sắc nét và quần ống suông xếp ly trước, mang lại phong thái tự tin chuẩn công sở hiện đại.', 890000)
  ON CONFLICT (code) DO NOTHING;
  SELECT id INTO v_pid FROM public.products WHERE code = 'LS-SB01';
  INSERT INTO public.product_variants (product_id, sku, color_name, color_hex, size, physical_stock) VALUES
    (v_pid, 'LS-SB01-KEM-S', 'Kem sáng', '#EFEADF', 'S', 5),
    (v_pid, 'LS-SB01-KEM-M', 'Kem sáng', '#EFEADF', 'M', 6),
    (v_pid, 'LS-SB01-KEM-L', 'Kem sáng', '#EFEADF', 'L', 4),
    (v_pid, 'LS-SB01-DEN-S', 'Đen than', '#23201E', 'S', 5),
    (v_pid, 'LS-SB01-DEN-M', 'Đen than', '#23201E', 'M', 6),
    (v_pid, 'LS-SB01-DEN-L', 'Đen than', '#23201E', 'L', 3)
  ON CONFLICT (sku) DO NOTHING;
  INSERT INTO public.product_images (product_id, color_name, image_url, is_primary, sort_order)
  SELECT v_pid, NULL, '/images/products/ls-sb01.jpg', TRUE, 1
  WHERE NOT EXISTS (SELECT 1 FROM public.product_images WHERE product_id = v_pid);

  -- Product 11 (Set bộ): Set Áo Croptop & Chân Váy Midi Linen
  INSERT INTO public.products (category_id, code, slug, name, material_desc, description, price_vnd)
  VALUES (v_cat_set, 'LS-SB02', 'set-croptop-chan-vay-midi-linen', 'Set Áo Croptop & Chân Váy Midi Linen',
    'Linen bột mềm mịn, thoáng khí cho ngày nắng.',
    'Thiết kế đồng bộ giúp rút ngắn thời gian phối đồ, có thể tách lẻ áo và chân váy để kết hợp cùng tủ đồ sẵn có.', 720000)
  ON CONFLICT (code) DO NOTHING;
  SELECT id INTO v_pid FROM public.products WHERE code = 'LS-SB02';
  INSERT INTO public.product_variants (product_id, sku, color_name, color_hex, size, physical_stock) VALUES
    (v_pid, 'LS-SB02-BE-S', 'Be tự nhiên', '#D8CBB8', 'S', 6),
    (v_pid, 'LS-SB02-BE-M', 'Be tự nhiên', '#D8CBB8', 'M', 7),
    (v_pid, 'LS-SB02-BE-L', 'Be tự nhiên', '#D8CBB8', 'L', 4),
    (v_pid, 'LS-SB02-NAU-S', 'Nâu đất', '#8B684E', 'S', 4),
    (v_pid, 'LS-SB02-NAU-M', 'Nâu đất', '#8B684E', 'M', 5),
    (v_pid, 'LS-SB02-NAU-L', 'Nâu đất', '#8B684E', 'L', 3)
  ON CONFLICT (sku) DO NOTHING;
  INSERT INTO public.product_images (product_id, color_name, image_url, is_primary, sort_order)
  SELECT v_pid, NULL, '/images/products/ls-sb02.jpg', TRUE, 1
  WHERE NOT EXISTS (SELECT 1 FROM public.product_images WHERE product_id = v_pid);

  -- Product 12 (Set bộ): Set Tweed Dáng Ngắn Sang Trọng
  INSERT INTO public.products (category_id, code, slug, name, material_desc, description, price_vnd)
  VALUES (v_cat_set, 'LS-SB03', 'set-tweed-dang-ngan-sang-trong', 'Set Tweed Dáng Ngắn Sang Trọng',
    'Vải tweed dệt ánh kim nhẹ, lót lụa mềm không cộm da.',
    'Áo khoác tweed ngắn phối chân váy chữ A đồng bộ, mang phong cách tiểu thư thanh lịch cho dịp đặc biệt.', 980000)
  ON CONFLICT (code) DO NOTHING;
  SELECT id INTO v_pid FROM public.products WHERE code = 'LS-SB03';
  INSERT INTO public.product_variants (product_id, sku, color_name, color_hex, size, physical_stock) VALUES
    (v_pid, 'LS-SB03-TRANG-S', 'Trắng kem', '#F4EFE6', 'S', 4),
    (v_pid, 'LS-SB03-TRANG-M', 'Trắng kem', '#F4EFE6', 'M', 5),
    (v_pid, 'LS-SB03-TRANG-L', 'Trắng kem', '#F4EFE6', 'L', 3),
    (v_pid, 'LS-SB03-DEN-S', 'Đen tuyền', '#1C1917', 'S', 4),
    (v_pid, 'LS-SB03-DEN-M', 'Đen tuyền', '#1C1917', 'M', 4),
    (v_pid, 'LS-SB03-DEN-L', 'Đen tuyền', '#1C1917', 'L', 2)
  ON CONFLICT (sku) DO NOTHING;
  INSERT INTO public.product_images (product_id, color_name, image_url, is_primary, sort_order)
  SELECT v_pid, NULL, '/images/products/ls-sb03.jpg', TRUE, 1
  WHERE NOT EXISTS (SELECT 1 FROM public.product_images WHERE product_id = v_pid);
END $$;

-- 5. Two Official Sample Coupons (1 public, 1 returning customer only)
INSERT INTO public.coupons (
  code, description, discount_type, discount_value, max_discount_vnd, min_order_vnd,
  starts_at, ends_at, max_uses, max_uses_per_customer, returning_only, is_active
) VALUES
  ('CHAOQUYKHACH', 'Ưu đãi mở bán: Giảm 30.000đ cho đơn từ 350.000đ', 'fixed', 30000, NULL, 350000,
   now() - INTERVAL '1 day', now() + INTERVAL '180 days', 200, 1, FALSE, TRUE),
  ('KHACHQUEN10', 'Tri ân khách quay lại: Giảm 10% (tối đa 80.000đ) cho đơn từ 400.000đ', 'percent', 10, 80000, 400000,
   now() - INTERVAL '1 day', now() + INTERVAL '180 days', 100, 2, TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 6. Demo Returning Customer (synthetic non-real phone & address) with 1 completed order for Mentor testing
INSERT INTO public.customers (
  phone_normalized, full_name, last_address, last_district, last_province, completed_orders_count
) VALUES (
  '0900000001', 'Khách Mẫu Thử Nghiệm', 'Số 10 Phố Mẫu', 'Quận Hoàn Kiếm', 'Hà Nội', 1
) ON CONFLICT (phone_normalized) DO NOTHING;

DO $$
DECLARE
  v_var_id UUID;
  v_oid UUID;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.orders WHERE idempotency_key = 'seed-returning-customer-order-001') THEN
    SELECT id INTO v_var_id FROM public.product_variants WHERE sku = 'LS-AO01-KEM-M';
    INSERT INTO public.orders (
      order_code, idempotency_key, payload_hash,
      customer_phone, customer_name, shipping_address, shipping_district, shipping_province, customer_note,
      payment_method, order_status, payment_status,
      subtotal_vnd, discount_vnd, shipping_fee_vnd, total_vnd,
      ever_completed, completed_at, stock_shipped, created_at
    ) VALUES (
      'DH2612010001', 'seed-returning-customer-order-001', 'seed-hash-001',
      '0900000001', 'Khách Mẫu Thử Nghiệm', 'Số 10 Phố Mẫu', 'Quận Hoàn Kiếm', 'Hà Nội', 'Đơn mẫu khởi tạo cho khách quen',
      'vietqr', 'completed', 'paid',
      390000, 0, 30000, 420000,
      TRUE, now() - INTERVAL '5 days', TRUE, now() - INTERVAL '6 days'
    ) RETURNING id INTO v_oid;

    INSERT INTO public.order_items (
      order_id, variant_id, product_name, color_name, size, sku, unit_price_vnd, quantity, line_total_vnd
    ) VALUES (
      v_oid, v_var_id, 'Áo Sơ Mi Tơ Lụa Cổ Đức', 'Kem sữa', 'M', 'LS-AO01-KEM-M', 390000, 1, 390000
    );

    INSERT INTO public.payment_transactions (
      order_id, tx_type, method, bank_tx_ref, expected_vnd, actual_vnd, note, created_at
    ) VALUES (
      v_oid, 'payment', 'vietqr', 'SEED-FT-2612010001', 420000, 420000, 'Giao dịch mẫu khởi tạo', now() - INTERVAL '6 days'
    );
  END IF;
END $$;
