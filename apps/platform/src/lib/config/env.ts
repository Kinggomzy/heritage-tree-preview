import { requireSecret } from './secrets';

type ServerEnvironment = {
  appUrl: string;
  databaseUrl: string;
  grampsApiUrl: string;
  grampsWebUrl: string;
  grampsBrokerKey: string;
};

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export function getServerEnvironment(): ServerEnvironment {
  return {
    appUrl: required('APP_URL'),
    databaseUrl: required('DATABASE_URL'),
    grampsApiUrl: required('GRAMPS_API_URL'),
    grampsWebUrl: required('GRAMPS_WEB_URL'),
    grampsBrokerKey: requireSecret('GRAMPS_BROKER_KEY') ?? required('GRAMPS_BROKER_KEY'),
  };
}
