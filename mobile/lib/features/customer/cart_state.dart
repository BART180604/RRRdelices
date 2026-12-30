class CartLine {
  CartLine({
    required this.productId,
    required this.slug,
    required this.name,
    required this.unitPriceXof,
    required this.quantity,
    required this.optionIds,
    required this.optionLabels,
    this.imageUrl,
    this.notes,
  });

  final String productId;
  final String slug;
  final String name;
  final int unitPriceXof;
  final int quantity;
  final List<String> optionIds;
  final List<String> optionLabels;
  final String? imageUrl;
  final String? notes;

  int get lineTotalXof => unitPriceXof * quantity;
}

class CartState {
  const CartState({this.lines = const []});
  final List<CartLine> lines;

  int get totalXof => lines.fold(0, (s, l) => s + l.lineTotalXof);
  int get itemCount => lines.fold(0, (s, l) => s + l.quantity);

  CartState add(CartLine line) => CartState(lines: [...lines, line]);
  CartState removeAt(int index) =>
      CartState(lines: [...lines]..removeAt(index));
  CartState clear() => const CartState();
}

String formatXofAmount(String raw) {
  final n = int.tryParse(raw) ?? 0;
  return formatXofInt(n);
}

String formatXofInt(int n) {
  final s = n.toString();
  final buf = StringBuffer();
  for (var i = 0; i < s.length; i++) {
    final pos = s.length - i;
    buf.write(s[i]);
    if (pos > 1 && pos % 3 == 1) buf.write(' ');
  }
  return '$buf F CFA';
}
