import { assistantApi } from '@/packages/assistant/api';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const port = process.env.PORT || '3000';
export const POST = assistantApi(
  process.env.NODE_ENV === 'development' ? null : ['127.0.0.1:' + port, 'localhost:' + port]
);
