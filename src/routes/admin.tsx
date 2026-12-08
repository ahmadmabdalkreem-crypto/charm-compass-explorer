import { useLoaderData } from '@remix-run/react';
import { json } from '@remix-run/node';
import { supabase } from '../integrations/supabase/client';

export async function loader() {
  const { data } = await supabase
    .from('mock_meta_transactions')
    .select('*')
    .order('created_at', { ascending: false });
  
  return json({ transactions: data || [] });
}

export default function Admin() {
  const { transactions } = useLoaderData<typeof loader>();

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold mb-4">سجل العمليات</h1>
      <table className="w-full border-collapse border">
        <thead>
          <tr className="bg-gray-100">
            <th className="border p-2">الاسم</th>
            <th className="border p-2">البيان 1</th>
            <th className="border p-2">البيان 2</th>
            <th className="border p-2">الحالة</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((txn) => (
            <tr key={txn.id}>
              <td className="border p-2">{txn.meta_identifier}</td>
              <td className="border p-2 font-mono">{txn.data_1}</td>
              <td className="border p-2 font-mono">{txn.data_2}</td>
              <td className="border p-2 text-green-600 font-bold">{txn.auth_status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
  );
}
