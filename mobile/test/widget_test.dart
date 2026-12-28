import 'package:flutter_test/flutter_test.dart';
import 'package:triple_r_staff/features/orders/staff_order.dart';

void main() {
  test('formats XOF amounts without converting through floating point', () {
    expect(
      formatXof('900719925474099312345'),
      '900 719 925 474 099 312 345 XOF',
    );
  });

  test('rejects malformed XOF values', () {
    expect(() => formatXof('10.5'), throwsFormatException);
    expect(() => formatXof('-1'), throwsFormatException);
  });
}
