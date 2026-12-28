ALTER TABLE "product_option_group"
  ADD CONSTRAINT "product_option_group_required_selection"
  CHECK (NOT "is_required" OR "max_select" >= 1);
