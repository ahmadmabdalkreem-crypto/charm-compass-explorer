import { useState } from "react";
import { CheckCircle2, CreditCard, ShieldCheck } from "lucide-react";

/** Presentation only: deliberately has no form, editable fields, storage or RPC. */
export function PaymentDemo({ brandLabel, logoUrl }: { brandLabel: string; logoUrl: string }) {
  const [complete, setComplete] = useState(false);
  return <section aria-label="عرض الدفع التجريبي" className="payment-demo-card space-y-6 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8" dir="rtl">
    <ol aria-label="خطوات تجربة الدفع" className="grid grid-cols-2 gap-3 rounded-2xl bg-muted p-3 text-xs sm:text-sm">
      <li aria-current={!complete ? "step" : undefined} className="flex items-center gap-2"><span className="payment-demo-step">{complete ? "✓" : "1"}</span>عرض البطاقة</li>
      <li aria-current={complete ? "step" : undefined} className="flex items-center gap-2"><span className="payment-demo-step">2</span>نتيجة التجربة</li>
    </ol>
    <div className="flex items-center justify-between gap-3">
      <div><p className="text-xs text-muted-foreground">متجر الروضتين · عرض فقط</p><h1 className="mt-1 text-xl font-bold">تجربة الدفع الآمنة</h1></div>
      <CreditCard className="h-7 w-7 shrink-0 text-gold" aria-hidden="true" />
    </div>
    <p className="rounded-xl bg-muted p-4 text-sm leading-7"><strong className="block">بيانات وهمية ثابتة فقط</strong>لا توجد حقول لإدخال بياناتك. لا نجمع أو نرسل بيانات بطاقة أو رمزًا سريًا، ولا يتم إنشاء طلب أو خصم مبلغ.</p>
    <div className="flex items-center gap-3" aria-hidden="true"><span className="h-px flex-1 bg-border" /><span className="text-sm text-muted-foreground">معاينة البطاقة</span><span className="h-px flex-1 bg-border" /></div>
    <div className="payment-demo-preview rounded-2xl p-5">
      <div className="flex items-center justify-between gap-3"><span className="text-xs font-semibold">بطاقة تجريبية · غير صالحة للدفع</span><span className="grid h-12 w-20 shrink-0 place-items-center rounded-lg bg-card p-2"><img src={logoUrl} alt={brandLabel} width={64} height={32} fetchPriority="high" className="h-8 w-16 object-contain" /></span></div>
      <p className="mt-6 text-left font-mono text-xl tracking-widest" dir="ltr">•••• •••• •••• 0000</p>
      <div className="mt-5 flex justify-between gap-3 text-sm"><span>عميل تجريبي</span><span dir="ltr">12/30</span></div>
    </div>
    <dl className="divide-y divide-border overflow-hidden rounded-xl border border-border text-sm">
      <div className="flex justify-between gap-3 p-4"><dt className="text-muted-foreground">اسم حامل البطاقة الوهمي</dt><dd>عميل تجريبي</dd></div>
      <div className="flex justify-between gap-3 p-4"><dt className="text-muted-foreground">المبلغ التجريبي</dt><dd className="font-semibold">8.000 د.ك</dd></div>
      <div className="flex justify-between gap-3 p-4"><dt className="text-muted-foreground">رمز الأمان</dt><dd>غير مطلوب · لا يُجمع</dd></div>
    </dl>
    <button type="button" onClick={() => setComplete(!complete)} className="payment-demo-button min-h-14 w-full rounded-xl px-4 py-3 text-base font-semibold">{complete ? "إعادة التجربة" : "عرض نتيجة التجربة"}</button>
    {complete && <div role="status" className="rounded-xl border border-border bg-muted p-4 text-sm leading-7"><CheckCircle2 className="mb-2 h-6 w-6 text-gold" aria-hidden="true" /><strong className="block">اكتمل العرض التجريبي</strong>لم تتم أي عملية دفع، ولم يُنشأ طلب أو تُرسل بيانات. سلتك لم تتغير.</div>}
    <p className="flex items-start gap-2 text-xs leading-6 text-muted-foreground"><ShieldCheck className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />هذا عرض داخل متجر الروضتين، وليس صفحة بنك أو بوابة دفع فعلية.</p>
  </section>;
}
