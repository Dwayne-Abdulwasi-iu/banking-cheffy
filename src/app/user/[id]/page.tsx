import { getDb } from '@/lib/mongo';
import { formatCurrency } from '@/lib/utils';

type Props = { params: { id: string } };

export default async function UserPage({ params }: Props) {
  const resolved = await Promise.resolve(params as any);
  const id = resolved?.id || (params as any).id;
  const db = await getDb();

  // Fetch accounts for this user id (Mongo stored userId as string)
  const accounts = await db.collection('accounts').find({ userId: id }).toArray();

  const total = accounts.reduce((s: number, a: any) => s + (parseFloat(a.balance || 0) || 0), 0);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Account Overview</h1>
      <p className="text-sm text-gray-600">User ID: {id}</p>

      <div className="bg-white p-6 rounded-2xl border border-gray-100">
        <h2 className="text-lg font-semibold">Total Balance</h2>
        <p className="text-3xl font-bold mt-2">{formatCurrency(total)}</p>
      </div>

      <div className="grid gap-4">
        {accounts.length === 0 ? (
          <div className="text-gray-500">No accounts found for this user.</div>
        ) : (
          accounts.map((acc: any) => (
            <div key={acc._id} className="bg-white p-4 rounded-lg border border-gray-100 flex justify-between">
              <div>
                <div className="text-sm text-gray-600">{acc.accountName || acc.accountType}</div>
                <div className="font-medium text-gray-900">{acc.accountNumber ? `****${String(acc.accountNumber).slice(-4)}` : ''}</div>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-500">Available</div>
                <div className="text-lg font-bold">{formatCurrency(acc.availableBalance || acc.balance || 0)}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
