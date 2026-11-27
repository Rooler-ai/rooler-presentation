import {
  brokersGetBrokers,
  brokersGetBroker,
  brokersCreateNewBroker,
  brokersUpdateExistingBroker,
} from "@/shared/api/generated/brokers/brokers";
import type {
  BrokerCreate,
  PageBrokerRead,
  BrokerRead,
  BrokerUpdate,
} from "@/shared/api/generated/models";

export interface BrokerFilters {
  name?: string;
  email?: string;
  status?: string;
  credit_score_min?: number;
  credit_score_max?: number;
  mc_number?: string;
  city?: string;
  state?: string;
  is_active?: boolean;
  has_credit_score?: boolean;
}

export interface BrokersListParams {
  search?: string;
  sort_by?:
    | "created_at"
    | "name"
    | "email"
    | "status"
    | "credit_score"
    | "mc_number"
    | "city"
    | "state"
    | "updated_at";
  sort_dir?: "asc" | "desc";
  page?: number;
  limit?: number;
  filter?: BrokerFilters;
  /** Unified server-side filters JSON (from query-config driven UI). */
  filters?: string | null;
  /** Unified sort clauses ("field:dir,field2:dir"), same engine as `filters`. */
  sort?: string | null;
}

function flattenParams(params?: BrokersListParams): Record<string, unknown> {
  if (!params) return {};
  const out: Record<string, unknown> = {};
  if (params.search) out.search = params.search;
  if (params.sort_by) out.sort_by = params.sort_by;
  if (params.sort_dir) out.sort_dir = params.sort_dir;
  if (params.page) out.page = params.page;
  if (params.limit) out.limit = params.limit;
  if (params.filters) out.filters = params.filters;
  if (params.sort) out.sort = params.sort;
  if (params.filter) {
    for (const [k, v] of Object.entries(params.filter)) {
      if (v !== undefined && v !== null) out[`filter[${k}]`] = v;
    }
  }
  return out;
}

async function listBrokers(params?: BrokersListParams): Promise<PageBrokerRead> {
  return brokersGetBrokers(flattenParams(params) as never);
}

async function getBrokerDetail(uuid: string): Promise<BrokerRead> {
  return brokersGetBroker(uuid);
}

async function createBroker(data: BrokerCreate): Promise<BrokerRead> {
  return brokersCreateNewBroker(data);
}

async function updateBroker(uuid: string, data: BrokerUpdate): Promise<BrokerRead> {
  return brokersUpdateExistingBroker(uuid, data);
}

export const brokerApi = {
  listBrokers,
  getBrokerDetail,
  createBroker,
  updateBroker,
};
