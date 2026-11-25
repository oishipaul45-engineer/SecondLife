
import { useMemo, useState } from "react";

import {
  MapPin, Search, X, ArrowUpRight,
  Package, Heart, Compass
} from "lucide-react";

import type { Listing } from "../services/api";
import { imageUrl } from "../services/api";

import "./LocalDiscovery.css";

type Props = {
  items: Listing[];
  userId: number;
  onClose: () => void;
  onSelect: (item: Listing) => void;
};

function normalize(value: string) {
  return value.toLowerCase()
    .normalize("NFKC")
    .replace(/[^\\p{L}\\p{N}]+/gu, " ")
    .trim();
}

export default function LocalDiscovery({
  items,
  userId,
  onClose,
  onSelect
}: Props) {
  const storageKey = `secondlife-locality-${userId}`;

  const [location, setLocation] = useState(() => {
    try {
      return localStorage.getItem(storageKey) || "";
    } catch {
      return "";
    }
  });

  const [category, setCategory] = useState("All");

  const [kind, setKind] = useState<
    "all" | "donation" | "request"
  >("all");

  const [saved, setSaved] = useState(false);

  const categories = [
    "All", "Books", "Clothing", "Furniture",
    "Electronics", "Transport", "Other"
  ];

  const locations = useMemo(() => {
    return Array.from(new Set(
      items
        .filter(item => item.available && item.owner_id !== userId)
        .map(item => item.location.trim())
        .filter(Boolean)
    )).sort();
  }, [items, userId]);

  const results = useMemo(() => {
    const query = normalize(location);

    const words = query.split(" ").filter(Boolean);

    return items.filter(item => {
      if (!item.available) return false;
      if (item.owner_id === userId) return false;

      if (category !== "All" && item.category !== category) {
        return false;
      }

      if (kind !== "all" && item.kind !== kind) {
        return false;
      }

      const itemLocation = normalize(item.location);

      return words.every(word =>
        itemLocation.split(" ").includes(word)
      );
    });
  }, [items, location, category, kind, userId]);

  function saveLocation() {
    try {
      localStorage.setItem(storageKey, location.trim());
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }

  return (
    <div
      className="modal-backdrop sl-local-overlay"
      onClick={onClose}
    >
      <section
        className="modal sl-local-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Around You"
        onClick={event => event.stopPropagation()}
        onKeyDown={event => {
          if (event.key === "Escape") onClose();
        }}
      >
        <button
          className="close-button"
          aria-label="Close Around You"
          onClick={onClose}
          autoFocus
        >
          <X />
        </button>

        <div className="sl-local-emblem">
          <Compass size={32} strokeWidth={1.4} />
        </div>

        <div className="section-tag">
          THE GOOD COLLECTIVE / AROUND YOU
        </div>

        <h2>Good things <em>grow closer.</em></h2>

        <p className="sl-local-intro">
          Find meaningful belongings and community
          needs in your neighbourhood.
        </p>

        <div className="sl-local-search">
          <MapPin size={21} />

          <input
            aria-label="Search locality"
            placeholder="Enter city or neighbourhood..."
            value={location}
            list="sl-known-localities"
            onChange={event => {
              setLocation(event.target.value);
              setSaved(false);
            }}
          />

          <datalist id="sl-known-localities">
            {locations.map(place => (
              <option key={place} value={place} />
            ))}
          </datalist>

          {location ? (
            <button
              aria-label="Clear locality"
              onClick={() => {
                setLocation("");
                setSaved(false);
              }}
            >
              <X size={17} />
            </button>
          ) : (
            <Search size={19} />
          )}
        </div>

        <button
          className="sl-local-save"
          onClick={saveLocation}
        >
          <Heart size={15} />
          {saved ? "Location saved" : "Remember my locality"}
        </button>

        <div className="sl-local-tabs">
          {([
            ["all", "Everything"],
            ["donation", "Donations"],
            ["request", "Community needs"]
          ] as const).map(([value, label]) => (
            <button
              key={value}
              className={kind === value ? "active" : ""}
              aria-pressed={kind === value}
              onClick={() => setKind(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="sl-local-categories">
          {categories.map(value => (
            <button
              key={value}
              aria-pressed={category === value}
              className={category === value ? "active" : ""}
              onClick={() => setCategory(value)}
            >
              {value}
            </button>
          ))}
        </div>

        <div className="sl-local-results-label">
          <strong>{results.length} community listings</strong>

          <span>
            {location.trim() || "All locations"}
          </span>
        </div>

        {results.length === 0 && (
          <div className="sl-local-empty">
            <Compass size={46} strokeWidth={1.2} />

            <h3>Nothing here just yet.</h3>

            <p>
              Try a broader locality or another category.
            </p>

            <button
              onClick={() => {
                setLocation("");
                setKind("all");
                setCategory("All");
                setSaved(false);
              }}
            >
              Explore all locations
            </button>
          </div>
        )}

        <div className="sl-local-grid">
          {results.map(item => (
            <article className="sl-local-card" key={item.id}>
              <div className="sl-local-image">
                {item.image_urls?.length ? (
                  <img
                    src={imageUrl(item.image_urls[0])}
                    alt={item.title}
                    loading="lazy"
                  />
                ) : (
                  <Package size={36} strokeWidth={1.2} />
                )}

                <small>
                  {item.kind === "donation"
                    ? "FREE TO A GOOD HOME"
                    : "COMMUNITY REQUEST"}
                </small>
              </div>

              <div className="sl-local-card-body">
                <span className="sl-local-category">
                  {item.category}
                </span>

                <h3>{item.title}</h3>

                <p>
                  <MapPin size={14} />
                  {item.location}
                </p>

                <button
                  className="sl-local-explore"
                  onClick={() => onSelect(item)}
                >
                  Explore listing
                  <ArrowUpRight size={17} />
                </button>
              </div>
            </article>
          ))}
        </div>

        <div className="sl-local-footnote">
          <Heart size={15} />
          Search uses the locality shared by each member,
          not their live position or exact distance.
          Always arrange exchanges in safe public places.
        </div>
      </section>
    </div>
  );
}
