import { default as CrmDashboard } from '@/payload/components/CrmDashboard';
import {
  default as ProductUsersView,
  ProductUsersNavLink,
} from '@/payload/components/ProductUsersView';

/** @type {import('payload').ImportMap} */
export const importMap = {
  '@/payload/components/CrmDashboard#default': CrmDashboard,
  '@/payload/components/ProductUsersView#default': ProductUsersView,
  '@/payload/components/ProductUsersView#ProductUsersNavLink': ProductUsersNavLink,
};
