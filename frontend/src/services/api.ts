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
