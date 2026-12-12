'use server';

import type { ServerFunctionClientArgs } from 'payload';
import { handleServerFunctions } from '@payloadcms/next/layouts';

import config from '../../payload.config';
import { importMap } from '@/app/(payload)/admin/importMap';

export async function payloadServerFunction(args: ServerFunctionClientArgs) {
  return handleServerFunctions({ ...args, config, importMap });
}
