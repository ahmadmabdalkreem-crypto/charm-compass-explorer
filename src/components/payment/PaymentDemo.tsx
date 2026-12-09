import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import visa from "@/assets/payment/visa.png.asset.json";
import mastercard from "@/assets/payment/mastercard.png.asset.json";
import knet from "@/assets/payment/knet.png.asset.json";

/** Design-only preview. Never accept, persist or submit payment information here. */
export function PaymentDemo() {
  const [method, setMethod] = useState<"card" | "knet">("card");
  const [complete, setComplete] = useState(false);
  return <section dir="rtl" aria-label="معاينة الدفع دون جمع بيانات" className="bg-muted/50 px-4 py-8 sm:py-14">
    <div className="mx-auto max-w-md space-y-6 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8">
      <div className="text-center">
        <span className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">عرض تجريبي فقط</span>
        <h1 className="mt-3 text-2xl font-bold">تجربة تصميم الدفع</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">تصميم من الملف المرفق ببيانات وهمية ثابتة. لا توجد حقول لإدخال بياناتك، ولا تُحفظ أو تُرسل بيانات دفع.</p>
      </div>
      <ol aria-label="خطوات تجربة الدفع" className="grid grid-cols-2 gap-3 rounded-2xl bg-accent p-3 text-sm text-accent-foreground">
        <li aria-current={!complete ? "step" : undefined}>١ · معاينة التصميم</li>
        <li aria-current={complete ? "step" : undefined}>٢ · نتيجة التجربة</li>
      </ol>
      <div className="flex items-center justify-between rounded-xl bg-muted p-4 text-sm"><span>مبلغ وهمي للعرض</span><strong dir="ltr">8.000 د.ك</strong></div>
      <div className="grid grid-cols-2 gap-3" aria-label="طريقة العرض">
        <button type="button" aria-label="معاينة البطاقة" aria-pressed={method === "card"} onClick={() => { setMethod("card"); setComplete(false); }} className={`flex min-h-18 items-center justify-center gap-2 rounded-xl border-2 p-3 ${method === "card" ? "border-gold bg-accent" : "border-border bg-card"}`}>
          <img src={visa.url} alt="Visa" width={50} height={32} className="h-8 w-12 object-contain" />
          <img src={mastercard.url} alt="Mastercard" width={50} height={32} className="h-8 w-12 object-contain" />
        </button>
        <button type="button" aria-label="معاينة كي نت" aria-pressed={method === "knet"} onClick={() => { setMethod("knet"); setComplete(false); }} className={`flex min-h-18 items-center justify-center rounded-xl border-2 p-3 ${method === "knet" ? "border-gold bg-accent" : "border-border bg-card"}`}>
          <img src={knet.url} alt="KNET" width={60} height={40} className="h-10 w-15 object-contain" />
        </button>
      </div>
      <h2 className="text-center text-sm font-semibold">{method === "card" ? "معاينة البطاقة" : "معاينة كي نت"} — بيانات غير قابلة للتعديل</h2>
      <dl className="divide-y divide-border overflow-hidden rounded-xl border border-input text-sm">
        <div className="p-4"><dt className="text-muted-foreground">الاسم الوهمي</dt><dd className="mt-1 font-medium">عميل تجريبي</dd></div>
        <div className="p-4"><dt className="text-muted-foreground">رقم توضيحي مقنّع</dt><dd dir="ltr" className="mt-1 text-right font-mono">•••• •••• •••• 0000</dd></div>
        <div className="grid grid-cols-2 divide-x divide-border"><div className="p-4"><dt className="text-muted-foreground">انتهاء وهمي</dt><dd className="mt-1">12 / 30</dd></div><div className="p-4"><dt className="text-muted-foreground">رمز الأمان</dt><dd className="mt-1">غير مطلوب</dd></div></div>
      </dl>
      <p className="flex gap-2 rounded-xl bg-muted p-3 text-xs leading-6 text-muted-foreground"><ShieldCheck aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" />هذه صفحة المتجر التجريبية وليست صفحة بنك. لا تنفّذ دفعًا ولا تنشئ طلبًا ولا تغيّر سلتك.</p>
      <button type="button" onClick={() => setComplete(true)} className="min-h-14 w-full rounded-xl bg-gold px-4 py-3 text-base font-semibold text-gold-foreground">تشغيل المحاكاة</button>
      {complete && <div role="status" className="rounded-xl border border-gold/30 bg-accent p-4 text-sm leading-6 text-accent-foreground"><CheckCircle2 aria-hidden="true" className="mb-2 h-6 w-6" />اكتملت المحاكاة فقط. لم تُرسل بيانات ولم يتم خصم مبلغ أو إنشاء طلب.</div>}
      <Link to="/checkout" className="flex min-h-11 items-center justify-center text-sm font-medium text-gold underline underline-offset-4">العودة لإتمام الطلب</Link>
    </div>
  </section>;
}
