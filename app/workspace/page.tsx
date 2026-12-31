import { Workspace } from '@/apps/web/Workspace';
export const metadata = { title: 'Release desk' };
export default async function Page({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  return <Workspace startNew={(await searchParams).new === '1'} />;
}
