
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { createPortal } from "react-dom";

import {
  X, HandHeart, BookOpen, Shirt,
  Armchair, Laptop, Bike, Package,
  MapPin, Building2, ShieldCheck,
  ArrowUpRight, Heart, RefreshCw
} from "lucide-react";

import { togetherApi, adminApi } from "../services/api";

import type {
  Organisation, Campaign, Contribution
} from "../services/api";

import "./Together.css";

type Tab = "explore" | "organisation" | "directory" | "admin";

const categories = [
  "Books", "Clothing", "Furniture",
  "Electronics", "Transport", "Other"
];

const icons = {
  Books: BookOpen,
  Clothing: Shirt,
  Furniture: Armchair,
  Electronics: Laptop,
  Transport: Bike,
  Other: Package
};

function value(data: FormData, key: string) {
  return String(data.get(key) || "").trim();
}

export default function Together({
  onClose
}: {
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("explore");

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [directory, setDirectory] = useState<Organisation[]>([]);
  const [organisation, setOrganisation] = useState<Organisation | null>(null);

  const [isAdmin, setIsAdmin] = useState(false);
  const [applications, setApplications] = useState<Organisation[]>([]);

  const [selected, setSelected] = useState<Campaign | null>(null);
  const [managing, setManaging] = useState<Campaign | null>(null);

  const [contributions, setContributions] = useState<Contribution[]>([]);

  const [review, setReview] = useState<Organisation | null>(null);
  const [reviewNote, setReviewNote] = useState("");

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");

    try {
      const [drives, orgs, mine, access] = await Promise.all([
        togetherApi.campaigns(),
        togetherApi.organisations(),
        togetherApi.mine(),
        adminApi.access()
      ]);

      setCampaigns(drives);
      setDirectory(orgs);
      setOrganisation(mine);
      setIsAdmin(access.allowed);

      if (access.allowed) {
        setApplications(await togetherApi.applications());
      } else {
        setApplications([]);
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load Together.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", escape);

    return () => window.removeEventListener("keydown", escape);
  }, [onClose]);

  async function action(
    task: () => Promise<unknown>,
    success: string
  ) {
    if (busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await task();
      setMessage(success);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to complete action.");
    } finally {
      setBusy(false);
    }
  }

  async function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const data = new FormData(event.currentTarget);

    await action(
      () => togetherApi.apply({
        name: value(data, "name"),
        organisation_type: value(data, "type"),
        description: value(data, "description"),
        location: value(data, "location"),
        website: value(data, "website"),
        registration_number: value(data, "registration")
      }),
      "Application submitted for administrator review."
    );
  }

  async function createCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const data = new FormData(form);

    await action(async () => {
      await togetherApi.create({
        title: value(data, "title"),
        description: value(data, "description"),
        category: value(data, "category"),
        location: value(data, "location"),
        unit: value(data, "unit"),
        target_quantity: Number(data.get("quantity"))
      });

      form.reset();
    }, "Your donation drive has been published.");
  }

  async function pledge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selected) return;

    const data = new FormData(event.currentTarget);
    const id = selected.id;

    await action(async () => {
      await togetherApi.contribute(
        id,
        Number(data.get("quantity")),
        value(data, "note")
      );

      setSelected(null);

    }, "Your pledge has been recorded. No donation is counted as received yet.");
  }

  async function manage(campaign: Campaign) {
    setError("");
    setManaging(null);
    setContributions([]);

    try {
      const items = await togetherApi.contributions(campaign.id);

      setContributions(items);
      setManaging(campaign);

    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load pledges.");
    }
  }

  async function receive(id: number) {
    if (!managing) return;

    if (!window.confirm("Confirm that these belongings were actually received?")) {
      return;
    }

    await action(async () => {
      await togetherApi.receive(id);

      setContributions(
        await togetherApi.contributions(managing.id)
      );

    }, "Contribution marked as received.");
  }

  async function decide(status: "approved" | "rejected") {
    if (!review || !reviewNote.trim()) return;

    await action(async () => {
      await togetherApi.review(
        review.id,
        status,
        reviewNote.trim()
      );

      setReview(null);
      setReviewNote("");

    }, "Organisation review recorded.");
  }

  return createPortal(
    <div className="sl-together-overlay" onClick={onClose}>
      <section
        className="sl-together-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Together"
        onClick={event => event.stopPropagation()}
      >
        <button
          className="sl-together-close"
          aria-label="Close Together"
          onClick={onClose}
          autoFocus
        >
          <X />
        </button>

        <div className="sl-together-emblem">
          <HandHeart size={34} strokeWidth={1.4} />
        </div>

        <div className="sl-together-kicker">
          THE GOOD COLLECTIVE / TOGETHER.
        </div>

        <h2>A little from many.<br />
          <em>A lot for someone.</em>
        </h2>

        <p className="sl-together-intro">
          Meaningful campaigns. Collective kindness. Real change.
        </p>

        <div className="sl-together-tabs">
          {([
            ["explore", "Explore drives"],
            ["organisation", "My organisation"],
            ["directory", "Organisations"]
          ] as const).map(([key, label]) => (
            <button
              key={key}
              className={tab === key ? "active" : ""}
              aria-pressed={tab === key}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}

          {isAdmin && (
            <button
              className={tab === "admin" ? "active" : ""}
              onClick={() => setTab("admin")}
            >
              <ShieldCheck size={15} /> Applications
            </button>
          )}

          <button
            disabled={loading}
            aria-label="Refresh Together"
            onClick={refresh}
          >
            <RefreshCw size={17} />
          </button>
        </div>

        {loading && <p>Gathering community stories...</p>}

        {error && (
          <p className="sl-together-error" role="alert">{error}</p>
        )}

        {message && (
          <p className="sl-together-success" role="status">{message}</p>
        )}

        {tab === "explore" && (
          <>
            {!loading && !error && campaigns.length === 0 && (
              <div className="sl-together-empty">
                <HandHeart size={52} strokeWidth={1.2} />
                <h3>Something beautiful begins here.</h3>
                <p>No active donation drives yet.</p>

                <button
                  className="sl-together-primary"
                  onClick={() => setTab("organisation")}
                >
                  Register an organisation
                  <ArrowUpRight size={17} />
                </button>
              </div>
            )}

            <div className="sl-together-grid">
              {campaigns.map((campaign, index) => {
                const Icon =
                  icons[campaign.category as keyof typeof icons] || Package;

                const percent = Math.min(
                  100,
                  Math.round(
                    campaign.received / campaign.target_quantity * 100
                  )
                );

                const owned =
                  organisation?.id === campaign.organisation_id;

                return (
                  <article
                    key={campaign.id}
                    className={`sl-together-card tone-${index % 4}`}
                  >
                    <div className="sl-together-art">
                      <div className="sl-together-orbit" />
                      <Icon size={64} strokeWidth={1.1} />
                      <Heart size={25} strokeWidth={1.3} />
                    </div>

                    <div className="sl-together-card-body">
                      <small>{campaign.category.toUpperCase()} DRIVE</small>

                      <h3>{campaign.title}</h3>

                      <div className="sl-together-verified">
                        <ShieldCheck size={16} />
                        {campaign.organisation}
                      </div>

                      <p>{campaign.description}</p>

                      <div className="sl-together-location">
                        <MapPin size={15} />
                        {campaign.location}
                      </div>

                      <div className="sl-together-progress">
                        <span style={{ width: `${percent}%` }} />
                      </div>

                      <div className="sl-together-count">
                        <strong>
                          {campaign.received} / {campaign.target_quantity} {campaign.unit} received
                        </strong>
                        <span>{percent}%</span>
                      </div>

                      <p className="sl-together-pledged">
                        {campaign.pledged} additional {campaign.unit} pledged
                      </p>

                      <button
                        className="sl-together-primary"
                        onClick={() => {
                          if (owned) {
                            setTab("organisation");
                            void manage(campaign);
                          } else {
                            setSelected(campaign);
                          }
                        }}
                      >
                        {owned ? "Manage contributions" : "Make a contribution"}
                        <ArrowUpRight size={17} />
                      </button>

                    </div>
                  </article>
                );
              })}
            </div>

            {selected && (
              <form className="sl-together-form" onSubmit={pledge}>
                <h3>Contribute to {selected.title}</h3>

                <label>
                  Quantity ({selected.unit})
                  <input
                    name="quantity"
                    type="number"
                    min="1"
                    max="1000"
                    defaultValue="1"
                    required
                  />
                </label>

                <label>
                  Optional note
                  <textarea name="note" maxLength={500} rows={3} />
                </label>

                <p>
                  This records a pledge, not a completed donation.
                  Arrange handover through independently verified
                  organisation contact channels.
                </p>

                <button className="sl-together-primary" disabled={busy}>
                  Confirm pledge
                </button>

                <button type="button" onClick={() => setSelected(null)}>
                  Cancel
                </button>
              </form>
            )}
          </>
        )}

        {tab === "organisation" && (
          <>
            {!organisation && !loading && !error && (
              <form className="sl-together-form" onSubmit={apply}>

                <h3>Become part of Together.</h3>

                <label>
                  Organisation name
                  <input name="name" minLength={3} maxLength={150} required />
                </label>

                <label>
                  Organisation type
                  <select name="type">
                    <option>NGO</option>
                    <option>Charity</option>
                    <option>Student organisation</option>
                    <option>Community group</option>
                  </select>
                </label>

                <label>
                  About your organisation
                  <textarea
                    name="description"
                    minLength={20}
                    maxLength={2000}
                    required
                    rows={4}
                  />
                </label>

                <label>
                  City or locality
                  <input name="location" minLength={2} maxLength={150} required />
                </label>

                <label>
                  Official website (optional)
                  <input name="website" type="url" maxLength={250} />
                </label>

                <label>
                  Registration number (if applicable)
                  <input name="registration" maxLength={100} />
                </label>

                <p>
                  Applications require human review before campaigns
                  can be published.
                </p>

                <button className="sl-together-primary" disabled={busy}>
                  Submit application <ArrowUpRight size={17} />
                </button>
              </form>
            )}

            {organisation && (
              <div className="sl-together-org">
                <Building2 size={30} strokeWidth={1.4} />
                <h3>{organisation.name}</h3>
                <small>APPLICATION: {organisation.status.toUpperCase()}</small>
                <p>{organisation.description}</p>

                {organisation.review_note && (
                  <p>Review note: {organisation.review_note}</p>
                )}

                {organisation.status === "pending" && (
                  <p>Your application is awaiting administrator review.</p>
                )}

                {organisation.status === "rejected" && (
                  <p>Campaign publishing is unavailable for this application.</p>
                )}
              </div>
            )}

            {organisation?.status === "approved" && (
              <>
                <form className="sl-together-form" onSubmit={createCampaign}>

                  <h3>Start a donation drive.</h3>

                  <label>
                    Campaign name
                    <input name="title" minLength={3} maxLength={150} required />
                  </label>

                  <label>
                    Campaign description
                    <textarea
                      name="description"
                      minLength={20}
                      maxLength={2000}
                      rows={4}
                      required
                    />
                  </label>

                  <label>
                    Category
                    <select name="category">
                      {categories.map(category => (
                        <option key={category}>{category}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Collection locality
                    <input name="location" minLength={2} maxLength={150} required />
                  </label>

                  <div className="sl-together-form-row">
                    <label>
                      Target quantity
                      <input
                        name="quantity"
                        type="number"
                        min="1"
                        max="100000"
                        required
                      />
                    </label>

                    <label>
                      Unit
                      <input
                        name="unit"
                        placeholder="Books, blankets..."
                        maxLength={40}
                        required
                      />
                    </label>
                  </div>

                  <button className="sl-together-primary" disabled={busy}>
                    Publish campaign <ArrowUpRight size={17} />
                  </button>

                </form>

                <h3>Your active campaigns</h3>

                {campaigns.filter(c =>
                  c.organisation_id === organisation.id
                ).map(campaign => (
                  <div className="sl-together-record" key={campaign.id}>
                    <strong>{campaign.title}</strong>
                    <p>
                      {campaign.received} received / {campaign.pledged} pledged
                    </p>

                    <button onClick={() => manage(campaign)}>
                      Manage contributions
                    </button>
                  </div>
                ))}

                {managing && (
                  <div className="sl-together-form">
                    <h3>Contributions: {managing.title}</h3>

                    {contributions.length === 0 && (
                      <p>No contributions yet.</p>
                    )}

                    {contributions.map(item => (
                      <div className="sl-together-record" key={item.id}>
                        <strong>
                          {item.quantity} {managing.unit}
                        </strong>

                        <p>{item.note || "No additional note."}</p>
                        <small>{item.status.toUpperCase()}</small>

                        {item.status === "pledged" && (
                          <button disabled={busy} onClick={() => receive(item.id)}>
                            Confirm receipt
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </>
        )}

        {tab === "directory" && (
          <div className="sl-together-grid">
            {!loading && directory.length === 0 && (
              <p>No approved organisations yet.</p>
            )}

            {directory.map(org => (
              <article className="sl-together-org" key={org.id}>
                <Building2 size={30} />
                <h3>{org.name}</h3>

                <div className="sl-together-verified">
                  <ShieldCheck size={16} />
                  Approved organisation
                </div>

                <p>{org.organisation_type}</p>
                <p>{org.description}</p>
                <p>{org.location}</p>

                {org.website && <p>Website: {org.website}</p>}
              </article>
            ))}
          </div>
        )}

        {tab === "admin" && isAdmin && (
          <>
            <h3>Organisation applications</h3>

            {!loading && applications.length === 0 && (
              <p>No pending applications.</p>
            )}

            {applications.map(org => (
              <article className="sl-together-record" key={org.id}>
                <small>APPLICATION #{org.id}</small>

                <h3>{org.name}</h3>
                <p>{org.organisation_type}</p>
                <p>{org.description}</p>
                <p>Locality: {org.location}</p>
                <p>Website: {org.website || "Not provided"}</p>
                <p>Registration: {org.registration_number || "Not provided"}</p>

                <button onClick={() => {
                  setReview(org);
                  setReviewNote("");
                }}>
                  Review application
                </button>
              </article>
            ))}

            {review && (
              <div className="sl-together-form">

                <h3>Review {review.name}</h3>

                <p>
                  Independently verify the organisation before
                  approving its application.
                </p>

                <label>
                  Verification findings / decision note
                  <textarea
                    value={reviewNote}
                    maxLength={1000}
                    onChange={e => setReviewNote(e.target.value)}
                    rows={4}
                  />
                </label>

                <div className="sl-together-form-row">
                  <button
                    disabled={busy || !reviewNote.trim()}
                    onClick={() => decide("approved")}
                  >
                    Approve organisation
                  </button>

                  <button
                    disabled={busy || !reviewNote.trim()}
                    onClick={() => decide("rejected")}
                  >
                    Reject application
                  </button>
                </div>

                <button onClick={() => setReview(null)}>Cancel</button>
              </div>
            )}
          </>
        )}

        <footer className="sl-together-footer">
          <Heart size={17} />
          Kindness is better together.
        </footer>

      </section>
    </div>,
    document.body
  );
}
