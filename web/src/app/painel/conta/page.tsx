import { AccountRoute } from './route-client';

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ de?: string | string[] }> }) {
  return <AccountRoute fromReview={(await searchParams).de === 'revisao'} />;
}
