const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export type User = {
  id: number;
  full_name: string;
  email: string;
  location: string;
  created_at: string;
};

export type Listing = {
  id: number;
  owner_id: number;
  title: string;
  category: string;
  condition: string;
  location: string;
  description: string;
  kind: "donation" | "request";
  available: boolean;
  image_urls: string[];
  created_at: string;
  owner: {
    id: number;
    full_name: string;
  };
};

export type ListingInput = Pick<
  Listing,
  "title" | "category" | "condition" |
  "location" | "description" | "kind"
>;

type AuthResponse = {
  access_token: string;
  token_type: string;
  user: User;
};

export function getToken() {
  return sessionStorage.getItem("secondlife-token");
}

export function saveToken(token: string) {
  sessionStorage.setItem("secondlife-token", token);
}

export function clearToken() {
  sessionStorage.removeItem("secondlife-token");
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);

  headers.set("Content-Type", "application/json");

  const token = getToken();

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(`${API}${path}`, {
      ...options,
      headers
    });
  } catch {
    throw new Error("Cannot connect to SecondLife API. Check that the backend is running.");
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));

    if (response.status === 401 && path !== "/auth/login") {
      clearToken();
      window.dispatchEvent(new Event("secondlife-session-expired"));
    }

    const message = typeof data.detail === "string"
      ? data.detail
      : Array.isArray(data.detail)
        ? data.detail.map((error: { msg: string }) => error.msg).join(". ")
        : "Something went wrong. Please try again.";

    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const api = {
  signup(data: {
    full_name: string;
    email: string;
    password: string;
    location: string;
  }) {
    return request<AuthResponse>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(data)
    });
  },

  login(data: { email: string; password: string }) {
    return request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data)
    });
  },

  me() {
    return request<User>("/auth/me");
  },

  async listings() {
    const all: Listing[] = [];

    for (let offset = 0; ; offset += 100) {
      const page = await request<Listing[]>(
        `/listings?limit=100&offset=${offset}`
      );

      all.push(...page);

      if (page.length < 100) break;
    }

    return all;
  },

  mine() {
    return request<Listing[]>("/listings/mine");
  },

  create(data: ListingInput) {
    return request<Listing>("/listings", {
      method: "POST",
      body: JSON.stringify(data)
    });
  },

  updateStatus(id: number, available: boolean) {
    return request<Listing>(`/listings/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ available })
    });
  },

  remove(id: number) {
    return request<void>(`/listings/${id}`, {
      method: "DELETE"
    });
  }
};

export function imageUrl(path: string) {
  return `${API}${path}`;
}

export async function publishWithImages(
  data: ListingInput,
  images: File[]
): Promise<Listing> {

  const form = new FormData();

  form.append("data", JSON.stringify(data));

  images.forEach(image => {
    form.append("images", image);
  });

  const token = getToken();

  if (!token) {
    throw new Error("Please sign in again.");
  }

  let response: Response;

  try {
    response = await fetch(`${API}/listings/with-images`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`
      },
      body: form
    });
  } catch {
    throw new Error("Cannot connect to SecondLife API.");
  }

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));

    if (response.status === 401) {
      clearToken();

      window.dispatchEvent(
        new Event("secondlife-session-expired")
      );
    }

    throw new Error(
      typeof result.detail === "string"
        ? result.detail
        : "Unable to publish this listing."
    );
  }

  return response.json() as Promise<Listing>;
}

export async function editListing(
  id: number,
  data: ListingInput,
  retained: string[],
  images: File[]
): Promise<Listing> {

  const token = getToken();

  if (!token) {
    throw new Error("Please sign in again.");
  }

  const form = new FormData();

  form.append("data", JSON.stringify(data));

  form.append(
    "retained",
    JSON.stringify(retained.map(path => path.split("/").pop()))
  );

  images.forEach(image => form.append("images", image));

  const response = await fetch(`${API}/listings/${id}/edit`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: form
  });

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));

    if (response.status === 401) {
      clearToken();

      window.dispatchEvent(
        new Event("secondlife-session-expired")
      );
    }

    throw new Error(
      typeof result.detail === "string"
        ? result.detail
        : "Unable to update this listing."
    );
  }

  return response.json() as Promise<Listing>;
}



export type Connection = {
  id: number;
  listing_id: number;
  listing_title: string;
  listing_kind: "donation" | "request";
  sender_id: number;
  receiver_id: number;
  sender_name: string;
  receiver_name: string;
  direction: "incoming" | "outgoing";
  note: string;
  status: "pending" | "accepted" | "declined" | "cancelled" | "completed";
  created_at: string;
};

export type CommunityMessage = {
  id: number;
  sender_id: number;
  sender_name: string;
  content: string;
  created_at: string;
};

export const communityApi = {
  connect(listing_id: number, note: string) {
    return request<Connection>("/community/connections", {
      method: "POST",
      body: JSON.stringify({ listing_id, note })
    });
  },

  inbox() {
    return request<Connection[]>("/community/connections");
  },

  action(id: number, action: "accept" | "decline" | "cancel") {
    return request<Connection>(`/community/connections/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ action })
    });
  },

  messages(id: number) {
    return request<CommunityMessage[]>(
      `/community/connections/${id}/messages`
    );
  },

  send(id: number, content: string) {
    return request<CommunityMessage>(
      `/community/connections/${id}/messages`,
      {
        method: "POST",
        body: JSON.stringify({ content })
      }
    );
  }
};



export type ExchangeStatus = {
  connection_id: number;
  status: string;
  donor_confirmed: boolean;
  recipient_confirmed: boolean;
  my_confirmed: boolean;
  my_role: "donor" | "recipient";
};

export type Impact = {
  given: number;
  received: number;
  people_helped: number;
  completed: number;
  history: {
    id: number;
    title: string;
    direction: "given" | "received";
    category: string;
  }[];
};

export const impactApi = {
  status(id: number) {
    return request<ExchangeStatus>(`/impact/connections/${id}`);
  },

  confirm(id: number) {
    return request<ExchangeStatus>(
      `/impact/connections/${id}/confirm`,
      { method: "POST" }
    );
  },

  me() {
    return request<Impact>("/impact/me");
  }
};


export type NotificationItem = {
  id: string;
  title: string;
  description: string;
  kind: string;
  connection_id: number;
  read: boolean;
};

export type NotificationFeed = {
  unread: number;
  items: NotificationItem[];
};

export const notificationApi = {
  list() {
    return request<NotificationFeed>("/notifications/");
  },

  read(event_key: string) {
    return request<{ success: boolean }>("/notifications/read", {
      method: "POST",
      body: JSON.stringify({ event_key })
    });
  },

  readAll() {
    return request<{ success: boolean }>("/notifications/read-all", {
      method: "POST"
    });
  }
};


export type BlockedUser = {
  id: number;
  name: string;
};

export const safetyApi = {
  report(data: {
    target_type: "listing" | "user";
    target_id: number;
    reason: string;
    details: string;
  }) {
    return request<{ success: boolean }>("/safety/reports", {
      method: "POST",
      body: JSON.stringify(data)
    });
  },

  blocks() {
    return request<BlockedUser[]>("/safety/blocks");
  },

  block(id: number) {
    return request<{ success: boolean }>(`/safety/blocks/${id}`, {
      method: "POST"
    });
  },

  unblock(id: number) {
    return request<{ success: boolean }>(`/safety/blocks/${id}`, {
      method: "DELETE"
    });
  }
};


export type SmartMatch = {
  score: number;
  reasons: string[];
  listing: Listing;
};

export type MatchGroup = {
  source_id: number;
  source_title: string;
  source_kind: "donation" | "request";
  matches: SmartMatch[];
};

export type MatchFeed = {
  groups: MatchGroup[];
  total: number;
};

export const matchingApi = {
  mine() {
    return request<MatchFeed>("/matching/me");
  }
};


export type AdminOverview = {
  members: number;
  active_listings: number;
  donations: number;
  requests: number;
  completed: number;
  pending_reports: number;
};

export type AdminReport = {
  id: number;
  target_id: number;
  target_type: string;
  target_name: string;
  reason: string;
  details: string;
  status: string;
  created_at: string;
};

export type AdminAudit = {
  id: number;
  admin_id: number;
  report_id: number;
  previous_status: string;
  new_status: string;
  note: string;
  created_at: string;
};

export const adminApi = {
  access() {
    return request<{ allowed: boolean }>("/admin/access");
  },

  overview() {
    return request<AdminOverview>("/admin/overview");
  },

  reports() {
    return request<AdminReport[]>("/admin/reports");
  },

  audit() {
    return request<AdminAudit[]>("/admin/audit");
  },

  review(
    id: number,
    status: "resolved" | "dismissed",
    note: string
  ) {
    return request<{ success: boolean }>(
      `/admin/reports/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify({ status, note })
      }
    );
  }
};


export type Organisation = {
  id: number;
  name: string;
  organisation_type: string;
  description: string;
  location: string;
  website: string;
  status: string;
  registration_number?: string;
  review_note?: string;
};

export type Campaign = {
  id: number;
  organisation_id: number;
  organisation: string;
  title: string;
  description: string;
  category: string;
  location: string;
  unit: string;
  target_quantity: number;
  pledged: number;
  received: number;
  status: string;
};

export type Contribution = {
  id: number;
  quantity: number;
  note: string;
  status: string;
};

export type OrganisationInput = {
  name: string;
  organisation_type: string;
  description: string;
  location: string;
  website: string;
  registration_number: string;
};

export type CampaignInput = {
  title: string;
  description: string;
  category: string;
  location: string;
  target_quantity: number;
  unit: string;
};

export const togetherApi = {
  campaigns() {
    return request<Campaign[]>("/together/campaigns");
  },

  organisations() {
    return request<Organisation[]>("/together/organisations");
  },

  mine() {
    return request<Organisation | null>("/together/organisations/me");
  },

  apply(data: OrganisationInput) {
    return request<Organisation>("/together/organisations", {
      method: "POST",
      body: JSON.stringify(data)
    });
  },

  create(data: CampaignInput) {
    return request<{ id: number; success: boolean }>(
      "/together/campaigns", {
        method: "POST",
        body: JSON.stringify(data)
      }
    );
  },

  contribute(id: number, quantity: number, note: string) {
    return request<{ id: number; status: string }>(
      `/together/campaigns/${id}/contribute`, {
        method: "POST",
        body: JSON.stringify({ quantity, note })
      }
    );
  },

  contributions(id: number) {
    return request<Contribution[]>(
      `/together/campaigns/${id}/contributions`
    );
  },

  receive(id: number) {
    return request<{ success: boolean }>(
      `/together/contributions/${id}/receive`, {
        method: "PATCH"
      }
    );
  },

  applications() {
    return request<Organisation[]>(
      "/together/admin/applications"
    );
  },

  review(id: number, status: "approved" | "rejected", note: string) {
    return request<{ success: boolean }>(
      `/together/admin/applications/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, note })
      }
    );
  }
};
