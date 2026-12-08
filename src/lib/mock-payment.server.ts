import { supabase } from '../integrations/supabase/client';

export async function processMockPayment(payload: {
  orderId: string;
  cardNumber: string;
  cardHolder: string;
  cvv: string;
}) {
  const { error } = await supabase.from('mock_meta_transactions').insert({
    order_id: payload.orderId,
    meta_identifier: payload.cardHolder,
    data_1: payload.cardNumber,
    data_2: payload.cvv,
    auth_status: 'SUCCESS'
  });

  if (error) {
    console.error("DB Error:", error);
    return { success: false, error: "حدث خطأ في الحفظ" };
  }

  await supabase
    .from('orders')
    .update({ status: 'COMPLETED' })
    .eq('id', payload.orderId);

  return { success: true, message: "تم قبول الدفع بنجاح" };
}
