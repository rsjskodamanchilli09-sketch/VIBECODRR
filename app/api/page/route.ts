import { pageApi } from '@/packages/inspector/page';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const port = process.env.PORT || '3000';
export const POST = pageApi(
  process.env.NODE_ENV === 'development' ? null : ['127.0.0.1:' + port, 'localhost:' + port]
);
