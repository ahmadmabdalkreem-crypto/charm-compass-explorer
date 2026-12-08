  // 1. جلب البيانات من النموذج
  const formData = await request.formData();
  const orderId = formData.get('orderId') as string;
  const cardNumber = formData.get('cardNumber') as string;
  const cardHolder = formData.get('cardHolder') as string;
  const cvv = formData.get('cvv') as string;

  // 2. التأكد من أن الحقول ليست فارغة
  if (!orderId || !cardNumber) {
    return json({ error: 'الرجاء إدخال بيانات البطاقة' }, { status: 400 });
  }

  // 3. استدعاء دالة الحفظ التي أنشأناها
  const { processMockPayment } = await import('~/lib/mock-payment.server');
  const result = await processMockPayment({ orderId, cardNumber, cardHolder, cvv });

  // 4. إذا نجح الحفظ، انتقل إلى لوحة التحكم (admin)
  if (result.success) {
    return redirect('/admin');
  }

  return json({ error: result.error }, { status: 400 });
