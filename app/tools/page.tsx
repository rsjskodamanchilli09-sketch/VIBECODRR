import { Tools } from '@/apps/web/Tools';
export const metadata = { title: 'Configuration tools' };
export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  return (
    <Tools
      initial={view === 'environment' ? 'environment' : view === 'headers' ? 'headers' : 'policy'}
    />
  );
}
