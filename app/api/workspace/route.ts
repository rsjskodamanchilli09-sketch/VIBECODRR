import { api } from '@/packages/storage/api';
import { workspace } from '@/packages/storage/repository';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const port = process.env.PORT || '3000';
const hosts = ['127.0.0.1:' + port, 'localhost:' + port];
const handle = api(workspace, process.env.NODE_ENV === 'development' ? null : hosts);
export const GET = handle;
export const POST = handle;
