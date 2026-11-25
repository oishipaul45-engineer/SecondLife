import EnforcementPanel from "./components/EnforcementPanel";

import {
  ChevronDown as CleanChevron,
  UserRound as CleanUser,
  Package as CleanPackage,
  BookOpen as CleanBook,
  LogOut as CleanLogout,
  HandHeart as CleanHandHeart
} from "lucide-react";

import "./CleanNavigation.css";

function closeCleanMenu(element: HTMLElement) {
  const menu = element.closest("details");

  if (menu instanceof HTMLDetailsElement) {
    menu.open = false;
  }
}

import { useEffect, useState, lazy, Suspense } from "react";
import type { FormEvent } from "react";
import { ArrowUpRight, Heart, Search, Plus, Menu, X, MapPin, Recycle, BookOpen, Armchair, Shirt, Laptop, Bike, Package, Gift, Check } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import "./App.css";
import Together from "./components/Together";
import { HandHeart as TogetherIcon } from "lucide-react";
import StewardRoom from "./components/StewardRoom";
import LocalDiscovery from "./components/LocalDiscovery";
import { Compass as LocalCompass } from "lucide-react";
import LeafCursor from "./components/LeafCursor";
import LivingHero from "./components/LivingHero";
import AuthPanel from "./components/AuthPanel";
import CommunityPanel from "./components/CommunityPanel";
import SmartMatching from "./components/SmartMatching";
import { Sparkles as MatchSparkles } from "lucide-react";
import CommunityCare from "./components/CommunityCare";
import type { CareTarget } from "./components/CommunityCare";
import { ShieldCheck, Flag } from "lucide-react";
import Notifications from "./components/Notifications";
import ImpactPanel from "./components/ImpactPanel";
import { Gift as ImpactGift } from "lucide-react";
import { MessageCircle } from "lucide-react";
import EditListingPanel from "./components/EditListingPanel";
import { MoreVertical, Pencil, Trash2, Archive, RotateCcw } from "lucide-react";
import PhotoUploader from "./components/PhotoUploader";
import PhotoGallery from "./components/PhotoGallery";
import { imageUrl, publishWithImages } from "./services/api";
import { api, getToken, clearToken } from "./services/api";
import type { User, Listing } from "./services/api";

const Scene = lazy(() => import("./components/SecondLifeScene"));

type Item = Listing;

const categories = [
  "All", "Books", "Clothing", "Furniture",
  "Electronics", "Transport", "Other"
];

const giveIdeas = [
  {
    category: "Books",
    title: "Textbooks & storybooks",
    eyebrow: "STUDY / STORY / SKILL",
    description: "Pass on notes, guidebooks, entrance prep books, novels and old study materials."
  },
  {
    category: "Furniture",
    title: "Chairs, tables & shelves",
    eyebrow: "COMFORT / UTILITY / HOME",
    description: "A study chair, side table or shelf could become someone else's everyday essential."
  },
  {
    category: "Clothing",
    title: "Clothes in good condition",
    eyebrow: "WARMTH / DIGNITY / CARE",
    description: "Share winterwear, casual outfits or wearable clothes that still deserve a second life."
  },
  {
    category: "Electronics",
    title: "Headphones, devices & tools",
    eyebrow: "LEARN / WORK / CONNECT",
    description: "Working gadgets, accessories and small electronics can help someone study or work."
  },
  {
    category: "Transport",
    title: "Cycles & travel essentials",
    eyebrow: "MOVE / COMMUTE / REACH",
    description: "A usable bicycle or transport-related essential can make daily life much easier."
  },
  {
    category: "Other",
    title: "Everyday useful things",
    eyebrow: "TOYS / LAMPS / BASICS",
    description: "Toys, lamps, utensils, bags and useful home objects can all be passed forward."
  }
];

function load<T,>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
}

function CategoryIcon({ category, size = 80 }: { category: string; size?: number }) {
  const Icon = category === "Books" ? BookOpen :
    category === "Clothing" ? Shirt :
    category === "Furniture" ? Armchair :
    category === "Electronics" ? Laptop :
    category === "Transport" ? Bike : Package;
  return <Icon size={size} strokeWidth={1.4} />;
}

export default function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [mine, setMine] = useState<Item[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [pending, setPending] = useState<"donation" | "request" | null>(null);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
  const [prefillCategory, setPrefillCategory] = useState("Books");
  const [formError, setFormError] = useState("");
  const [apiError, setApiError] = useState("");
  const [saved, setSaved] = useState<number[]>(() => load("secondlife-saved-v2", []));
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("all");
  const [modal, setModal] = useState<"donation" | "request" | null>(null);
  const [selected, setSelected] = useState<Item | null>(null);
  const [communityOpen, setCommunityOpen] = useState(false);
  const [togetherOpen, setTogetherOpen] = useState(false);
  const [localOpen, setLocalOpen] = useState(false);
  const [matchingOpen, setMatchingOpen] = useState(false);
  const [careOpen, setCareOpen] = useState(false);
  const [careTarget, setCareTarget] = useState<CareTarget | null>(null);
  const [impactOpen, setImpactOpen] = useState(false);
  const [connectItem, setConnectItem] = useState<Item | null>(null);
  const [editing, setEditing] = useState<Item | null>(null);
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState("");
  const [show3D, setShow3D] = useState(() =>
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    let active = true;

    if (getToken()) {
      api.me()
        .then(profile => {
          if (active) setUser(profile);
        })
        .catch(() => {});
    }

    function expire() {
    setTogetherOpen(false);
    setLocalOpen(false);
      setMatchingOpen(false);
      setCareOpen(false);
      setCareTarget(null);
      setImpactOpen(false);
      setCommunityOpen(false);
      setConnectItem(null);
      setEditing(null);
      setUser(null);
      setMine([]);
      setModal(null);
      setSelected(null);
      setToast("Session expired. Please sign in again.");
    }

    window.addEventListener("secondlife-session-expired", expire);

    return () => {
      active = false;
      window.removeEventListener("secondlife-session-expired", expire);
    };
  }, []);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setApiError("");

    Promise.all([
      api.listings(),
      user ? api.mine() : Promise.resolve([])
    ])
      .then(([publicItems, personalItems]) => {
        if (!active) return;
        setItems(publicItems);
        setMine(personalItems);
      })
      .catch(err => {
        if (active) setApiError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [user]);

  async function refreshListings() {
    const publicItems = await api.listings();
    setItems(publicItems);

    if (user) {
      setMine(await api.mine());
    } else {
      setMine([]);
    }
  }

  useEffect(() => {
    if (!modal) setPhotos([]);
  }, [modal]);

  function openListing(
    kind: "donation" | "request",
    categoryName?: string
  ) {
    setFormError("");

    const initialCategory =
      categoryName ?? (kind === "request" ? "Other" : "Books");

    setPrefillCategory(initialCategory);

    if (!user) {
      setPending(kind);
      setAuthOpen(true);
      return;
    }

    setModal(kind);
  }

  function authenticated(profile: User) {
    setUser(profile);
    setAuthOpen(false);
    setToast(`Welcome, ${profile.full_name.split(" ")[0]}!`);

    if (pending) setModal(pending);

    setPending(null);
  }

  function startEditing(item: Item) {
    if (user?.id !== item.owner_id) return;

    setSelected(null);
    setEditing(item);
  }

  function listingEdited(updated: Item) {
    setMine(old =>
      old.map(item => item.id === updated.id ? updated : item)
    );

    setItems(old => {
      if (!updated.available) {
        return old.filter(item => item.id !== updated.id);
      }

      return old.some(item => item.id === updated.id)
        ? old.map(item => item.id === updated.id ? updated : item)
        : [updated, ...old];
    });

    setEditing(null);
    setToast("Your listing has been updated!");
  }

  function openCommunity(item: Item | null = null) {
    setMenu(false);

    if (!user) {
      setSelected(null);
      setToast("Please sign in to connect with the community.");
      setPending(null);
      setAuthOpen(true);
      return;
    }

    setSelected(null);
    setConnectItem(item);
    setCommunityOpen(true);
  }

  function signOut() {
    setTogetherOpen(false);
    setLocalOpen(false);
    setMatchingOpen(false);
    setCareOpen(false);
    setCareTarget(null);
    setImpactOpen(false);
    setCommunityOpen(false);
    setConnectItem(null);
    setEditing(null);
    clearToken();
    setUser(null);
    setMine([]);
    setSelected(null);
    setModal(null);
    setView("all");
    setToast("You have been signed out.");
  }

  useEffect(() => {
    localStorage.setItem("secondlife-saved-v2", JSON.stringify(saved));
  }, [saved]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    function move(event: MouseEvent) {
      document.documentElement.style.setProperty("--mx", `${event.clientX}px`);
      document.documentElement.style.setProperty("--my", `${event.clientY}px`);
    }
    window.addEventListener("mousemove", move);
    return () => window.removeEventListener("mousemove", move);
  }, []);

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setModal(null);
        setSelected(null);
        setMenu(false);
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);

  const visible = (view === "mine" ? mine : items).filter(item =>
    (category === "All" || item.category === category) &&
    (view === "all" || view === "mine" || (view === "saved" ? saved.includes(item.id) : item.kind === view)) &&
    `${item.title} ${item.description} ${item.location}`.toLowerCase().includes(search.toLowerCase())
  );

  function toggleSave(id: number) {
    setSaved(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);
  }

  function discover(mode = "all") {
    setView(mode);
    setCategory("All");
    setSearch("");
    setMenu(false);
    document.getElementById("discover")?.scrollIntoView({ behavior: "smooth" });
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!modal || !user || publishing) return;

    if (modal === "donation" && photos.length === 0) {
      setFormError("Please add at least one photograph of your item.");
      return;
    }

    const data = new FormData(event.currentTarget);

    setPublishing(true);
    setFormError("");

    try {
      const listing = await publishWithImages({
        title: String(data.get("title")).trim(),
        category: String(data.get("category")),
        condition: String(data.get("condition")),
        location: String(data.get("location")).trim(),
        description: String(data.get("description")).trim(),
        kind: modal
      }, photos);

      setItems(old => [listing, ...old.filter(x => x.id !== listing.id)]);
      setMine(old => [listing, ...old.filter(x => x.id !== listing.id)]);

      setModal(null);
      setPrefillCategory("Books");
      setToast("Your listing is now published!");
      discover();

    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to publish.");
    } finally {
      setPublishing(false);
    }
  }

  async function changeAvailability(item: Item) {
    try {
      const updated = await api.updateStatus(item.id, !item.available);

      setSelected(old =>
        old?.id === updated.id ? updated : old
      );
      setMine(old => old.map(x => x.id === updated.id ? updated : x));
      setItems(old => updated.available
        ? [updated, ...old.filter(x => x.id !== updated.id)]
        : old.filter(x => x.id !== updated.id));

      setToast(updated.available ? "Listing is available again." : "Listing marked as closed.");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Unable to update.");
    }
  }

  async function deleteItem(item: Item) {
    if (!window.confirm("Permanently delete this listing?")) return;

    try {
      await api.remove(item.id);

      setItems(old => old.filter(x => x.id !== item.id));
      setMine(old => old.filter(x => x.id !== item.id));
      setSaved(old => old.filter(x => x !== item.id));
      setSelected(null);
      setToast("Listing deleted.");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Unable to delete.");
    }
  }

  return (
    <>


      <LeafCursor />
      <header className="navbar sl-clean-nav">

  <a className="brand" href="#">
    second<span>life.</span>
  </a>

  <nav className={menu ? "navigation open" : "navigation"}>

    <button onClick={() => discover()}>
      Discover
    </button>

    <details className="sl-clean-dropdown">

      <summary>
        Community <CleanChevron size={14} />
      </summary>

      <div className="sl-clean-popover">

        <small>EXPLORE THE COLLECTIVE</small>

        {user && (
          <button onClick={event => {
            const dropdown = event.currentTarget.closest("details");

            if (dropdown instanceof HTMLDetailsElement) {
              dropdown.open = false;
            }

            setMenu(false);
            setTogetherOpen(true);
          }}>
            <TogetherIcon size={19} />
            Together
          </button>
        )}


        {user && (
          <>
            <button onClick={e => {
              closeCleanMenu(e.currentTarget);
              setLocalOpen(true);
            }}>
              <LocalCompass size={19} />
              Around You
            </button>

            <button onClick={e => {
              closeCleanMenu(e.currentTarget);
              setMatchingOpen(true);
            }}>
              <MatchSparkles size={19} />
              Smart Matches
            </button>
          </>
        )}

        <button onClick={e => {
          closeCleanMenu(e.currentTarget);
          discover("request");
        }}>
          <CleanHandHeart size={19} />
          Community needs
        </button>

        {user && (
          <button onClick={e => {
            closeCleanMenu(e.currentTarget);
            setCareTarget(null);
            setCareOpen(true);
          }}>
            <ShieldCheck size={19} />
            Community Care
          </button>
        )}

        <a href="#mission" onClick={e => {
          closeCleanMenu(e.currentTarget);
          setMenu(false);
        }}>
          <CleanBook size={19} />
          Our mission
        </a>

      </div>

    </details>

  </nav>

  <div className="nav-actions">

    {user && (
      <Notifications
        key={user.id}
        onOpenInbox={() => openCommunity()}
      />
    )}

    <button
      className="sl-clean-icon"
      aria-label="Community inbox"
      title="Inbox"
      onClick={() => openCommunity()}
    >
      <MessageCircle size={22} strokeWidth={1.7} />
    </button>

    {user ? (
      <details className="sl-clean-dropdown sl-clean-account">

        <summary
          className="sl-clean-avatar"
          aria-label="Account menu"
        >
          <CleanUser size={20} />
          <CleanChevron size={13} />
        </summary>

        <div className="sl-clean-popover">

          <div className="sl-clean-profile">
            <div className="sl-clean-initial">
              {user.full_name.charAt(0).toUpperCase()}
            </div>

            <div>
              <strong>{user.full_name}</strong>
              <small>GOOD COLLECTIVE MEMBER</small>
            </div>
          </div>

          <div className="sl-clean-rule" />

          <button onClick={e => {
            closeCleanMenu(e.currentTarget);
            discover("mine");
          }}>
            <CleanPackage size={19} />
            My listings
          </button>

          <button onClick={e => {
            closeCleanMenu(e.currentTarget);
            setImpactOpen(true);
          }}>
            <ImpactGift size={19} />
            My impact
          </button>

          <button onClick={e => {
            closeCleanMenu(e.currentTarget);
            discover("saved");
          }}>
            <Heart size={19} />
            Saved items ({saved.length})
          </button>

          <div className="sl-clean-admin">
            <StewardRoom
              key={user.id}
              userId={user.id}
            />
<EnforcementPanel key={`enforce-${user.id}`} userId={user.id} />
          </div>

          <div className="sl-clean-rule" />

          <button onClick={e => {
            closeCleanMenu(e.currentTarget);
            signOut();
          }}>
            <CleanLogout size={19} />
            Sign out
          </button>

        </div>

      </details>
    ) : (
      <>
        <button
          className="sl-signin"
          onClick={() => setAuthOpen(true)}
        >
          Sign in
        </button>

        <button
          className="sl-clean-icon"
          aria-label="Saved items"
          onClick={() => discover("saved")}
        >
          <Heart size={20} />
        </button>
      </>
    )}

    <button
      className="nav-give"
      onClick={() => openListing("donation")}
    >
      Give something <ArrowUpRight size={17} />
    </button>

    <button
      className="menu-button"
      aria-label="Toggle navigation"
      aria-expanded={menu}
      onClick={() => setMenu(!menu)}
    >
      {menu ? <X /> : <Menu />}
    </button>

  </div>

</header>

      <main>
        <LivingHero onGive={() => openListing("donation")} onFind={() => discover()} onNeed={() => openListing("request")} onCategory={name => { discover(); setCategory(name); }} />
        <section className="give-ideas" id="give-ideas">
          <div className="section-tag">00 / WHAT CAN YOU GIVE?</div>

          <div className="section-heading">
            <h2>A little shelf of<br /><em>possibilities.</em></h2>
            <p>
              Start with what you already have. A useful object can make a real difference to someone else.
            </p>
          </div>

          <div className="give-grid">
            {giveIdeas.map((idea, index) => (
              <article className="give-card" key={idea.category}>
                <div className={`give-art art-${index % 5}`}>
                  <span className="give-code">CAN GIVE / {idea.category.toUpperCase()}</span>

                  <div className="give-symbol">
                    <CategoryIcon category={idea.category} size={96} />
                  </div>

                  <span className="give-tag">{idea.eyebrow}</span>
                </div>

                <div className="give-info">
                  <div className="item-category">{idea.category}</div>
                  <h3>{idea.title}</h3>
                  <p>{idea.description}</p>

                  <button
                    className="give-link"
                    onClick={() => openListing("donation", idea.category)}
                  >
                    Give this type <ArrowUpRight size={18} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="discover" id="discover">
          <div className="section-tag">01 / THE GOOD STUFF</div>
          <div className="section-heading">
            <h2>The community<br /><em>noticeboard.</em></h2>
            <p>Discover belongings looking for another home. No price tags. Just people helping people.</p>
          </div>

          <div className="filter-bar">
            <div className="view-tabs">
              {[["all", "Everything"], ["donation", "Available"], ["request", "Needed"], ["saved", "Saved"], ...(user ? [["mine", "My listings"]] : [])].map(([value, label]) => (
                <button key={value} className={view === value ? "active" : ""} onClick={() => setView(value)}>{label}</button>
              ))}
            </div>
            <label className="search-box"><Search size={19} /><input aria-label="Search listings" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find something..." /></label>
          </div>

          <div className="categories">
            {categories.map(name => <button key={name} className={category === name ? "active" : ""} onClick={() => setCategory(name)}>{name}</button>)}
          </div>

          <div className="results-label">{visible.length} ITEMS / {view === "mine" ? "YOUR LISTINGS" : "COMMUNITY LISTINGS"}</div>

          {loading && (
            <div className="sl-loading" role="status">Finding good things...</div>
          )}

          {apiError && (
            <div className="sl-api-error" role="alert">
              <p>{apiError}</p>
              <button onClick={() => {
                setApiError("");
                setLoading(true);
                refreshListings()
                  .catch(err => setApiError(err.message))
                  .finally(() => setLoading(false));
              }}>Try again</button>
            </div>
          )}

          <div className="item-grid">
            <AnimatePresence mode="popLayout">
              {visible.map((item, index) => (
                <motion.article layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} key={item.id} className="item-card">
                  <div className={`item-image art-${index % 5} ${item.image_urls?.length ? "sl-has-photo" : ""}`}>
                    <span className="item-code">SL / {String(item.id).slice(-4).padStart(4, "0")}</span>
                    <button className={`heart-button ${saved.includes(item.id) ? "liked" : ""}`} aria-label={saved.includes(item.id) ? "Remove saved item" : "Save item"} aria-pressed={saved.includes(item.id)} onClick={() => toggleSave(item.id)}><Heart size={21} fill={saved.includes(item.id) ? "currentColor" : "none"} /></button>
                    {item.image_urls?.length ? (
                      <>
                        <img
                          className="sl-card-photo"
                          src={imageUrl(item.image_urls[0])}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                        />
                        <span className="sl-photo-count">
                          {item.image_urls.length} PHOTO{item.image_urls.length > 1 ? "S" : ""}
                        </span>
                      </>
                    ) : (
                      <motion.div
                        className="item-symbol"
                        whileHover={{ rotate: -8, scale: 1.12 }}
                      >
                        <CategoryIcon category={item.category} />
                      </motion.div>
                    )}
                    <span className="item-tag">{!item.available ? "CLOSED" : item.kind === "donation" ? "FREE TO A GOOD HOME" : "COMMUNITY REQUEST"}</span>
                  </div>
                  <div className="item-information">
                    <div className="item-category">{item.category} / {item.condition}</div>
                    <h3>{item.title}</h3>
                    <div className="item-footer">
                      <span>
                        <MapPin size={14} />
                        {item.location}
                      </span>

                      <div className="sl-card-actions">

                        {user?.id === item.owner_id && (
                          <details className="sl-listing-menu">
                            <summary aria-label={`Manage ${item.title}`}>
                              <MoreVertical size={19} />
                            </summary>

                            <div className="sl-listing-dropdown">

                              <button
                                onClick={event => {
                                  event.currentTarget.closest("details")?.removeAttribute("open");
                                  startEditing(item);
                                }}
                              >
                                <Pencil size={15} />
                                Edit listing
                              </button>

                              <button
                                onClick={event => {
                                  event.currentTarget.closest("details")?.removeAttribute("open");
                                  changeAvailability(item);
                                }}
                              >
                                {item.available
                                  ? <Archive size={15} />
                                  : <RotateCcw size={15} />}
                                {item.available
                                  ? "Mark as closed"
                                  : "Reopen listing"}
                              </button>

                              <button
                                className="sl-delete-action"
                                onClick={event => {
                                  event.currentTarget.closest("details")?.removeAttribute("open");
                                  deleteItem(item);
                                }}
                              >
                                <Trash2 size={15} />
                                Delete listing
                              </button>

                            </div>
                          </details>
                        )}

                        <button
                          aria-label={`View ${item.title}`}
                          onClick={() => setSelected(item)}
                        >
                          <ArrowUpRight size={22} />
                        </button>

                      </div>
                    </div>
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>

          {!loading && !apiError && visible.length === 0 && <div className="empty"><Package size={45} /><h3>Nothing here yet.</h3><p>Be the first to give something, or try another category.</p><button className="button lime" onClick={() => { setCategory("All"); setSearch(""); setView("all"); }}>See everything</button></div>}
        </section>

        <section className="request-section">
          <div>
            <div className="section-tag">02 / IT IS OKAY TO ASK.</div>
            <h2>It is okay<br />to <em>ask.</em></h2>
          </div>
          <div className="request-copy">
            <Heart size={48} strokeWidth={1.4} />
            <p>Everyone needs a little help sometimes. Post what you're looking for and give someone the opportunity to help.</p>
            <button className="button lime" onClick={() => openListing("request")}>Make a request <Plus /></button>
          </div>
        </section>

        <section className="living-exhibition" aria-label="Objects worth saving">
          <div><span className="section-tag">03 / THE OBJECT ROOM</span><h2>Not just things.<br/><em>Little histories.</em></h2><p>Explore familiar objects that deserve another home.</p><button className="button lime" onClick={() => setShow3D(!show3D)}>{show3D ? "Pause 3D" : "Explore in 3D"}</button></div>
          <div className="living-stage">{show3D ? <Suspense fallback={<Armchair size={90}/>}><Scene /></Suspense> : <div className="living-static"><BookOpen size={65}/><Armchair size={95}/><Gift size={65}/></div>}</div>
        </section>
        <section className="mission" id="mission">
          <div className="section-tag">03 / SMALL ACTS. BIG CHANGE.</div>
          <h2>A little more<br /><em>human.</em></h2>
          <div className="mission-grid">
            <div><Gift size={36} /><strong>01.</strong><h3>Give what you can.</h3><p>Pass on usable belongings instead of throwing them away.</p></div>
            <div><Heart size={36} /><strong>02.</strong><h3>Receive with dignity.</h3><p>Everyone deserves access to the things they need.</p></div>
            <div><Recycle size={36} /><strong>03.</strong><h3>Keep good going.</h3><p>Give everyday objects a longer, more meaningful life.</p></div>
          </div>
        </section>
      </main>

      <footer>
        <div className="footer-logo">secondlife.<p>Good things go round. Keep them going.</p></div>
        <div className="footer-bottom"><span>2026 / SECOND LIFE PROJECT</span><span>BUILT FOR PEOPLE. NOT PROFIT.</span><a href="#">BACK TO TOP <ArrowUpRight size={15} /></a></div>
      
        <div style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "24px",
          padding: "20px",
          fontSize: "12px"
        }}>
          <a href="/privacy.html">Privacy policy</a>
          <a href="/terms.html">Terms of use</a>
          <a href="/guidelines.html">Community guidelines</a>
        </div>
</footer>

      <AnimatePresence>
        {impactOpen && user && (
          <ImpactPanel
            key="my-impact"
            onClose={() => setImpactOpen(false)}
          />
        )}

        {careOpen && user && (
          <CommunityCare
            target={careTarget}
            onClose={() => {
              setCareOpen(false);
              setCareTarget(null);
            }}
          />
        )}

        {matchingOpen && user && (
          <SmartMatching
            key="smart-matching"
            onClose={() => setMatchingOpen(false)}
            onSelect={item => {
              setMatchingOpen(false);
              setSelected(item);
            }}
            onCreate={kind => {
              setMatchingOpen(false);
              openListing(kind);
            }}
          />
        )}

        {localOpen && user && (
          <LocalDiscovery
            items={items}
            userId={user.id}
            onClose={() => setLocalOpen(false)}
            onSelect={item => {
              setLocalOpen(false);
              setSelected(item);
            }}
          />
        )}

        {togetherOpen && user && (
          <Together onClose={() => setTogetherOpen(false)} />
        )}

        {communityOpen && user && (
          <CommunityPanel
            key={connectItem ? `connect-${connectItem.id}` : "inbox"}
            user={user}
            listing={connectItem}
            onClose={() => {
              setCommunityOpen(false);
              setConnectItem(null);
              refreshListings().catch(err => setToast(err.message));
            }}
            onSent={() => {
              setCommunityOpen(false);
              setConnectItem(null);
              setToast("Connection sent! Check your inbox.");
            }}
          />
        )}

        {editing && user?.id === editing.owner_id && (
          <EditListingPanel
            key={`edit-${editing.id}`}
            item={editing}
            onClose={() => setEditing(null)}
            onSuccess={listingEdited}
          />
        )}

        {authOpen && (
          <AuthPanel
            key="authentication"
            onClose={() => {
              setAuthOpen(false);
              setPending(null);
            }}
            onSuccess={authenticated}
          />
        )}

        {modal && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setModal(null)}>
            <motion.section role="dialog" aria-modal="true" aria-label={modal === "donation" ? "Donate an item" : "Request an item"} className="modal" initial={{ y: 35, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, opacity: 0 }} onClick={e => e.stopPropagation()}>
              <button className="close-button" aria-label="Close" onClick={() => setModal(null)}><X /></button>
              <div className="section-tag">EVERY LITTLE THING COUNTS.</div>
              <h2>{modal === "donation" ? "Give it a new life." : "Tell us what you need."}</h2>
              <form onSubmit={publish}>
                <PhotoUploader
                  files={photos}
                  onChange={setPhotos}
                  disabled={publishing}
                />
                <small>
                  {modal === "donation"
                    ? "At least one photograph is required for donations."
                    : "Photographs are optional for requests."}
                </small>
                <label>Item name<input name="title" required maxLength={100} placeholder="e.g. A study table" /></label>
                <label>Category<select name="category" defaultValue={prefillCategory}>{categories.slice(1).map(name => <option key={name}>{name}</option>)}</select></label>
                <label>Condition<select name="condition"><option>Like new</option><option>Good</option><option>Fair</option><option>Any usable condition</option></select></label>
                <label>Locality<input name="location" required maxLength={80} placeholder="Area or city, not your home address" /></label>
                <label>Description<textarea name="description" required maxLength={500} rows={3} placeholder="Tell us a little about the item..." /></label>
                {formError && <div className="sl-auth-error" role="alert">{formError}</div>}
                <button className="button blue" type="submit" disabled={publishing}>
                  {publishing ? "Publishing..." : modal === "donation" ? "Publish donation" : "Publish request"}
                  <ArrowUpRight />
                </button>
                <small>Your listing will be visible to the community. Do not include private contact details or your home address.</small>
              </form>
            </motion.section>
          </motion.div>
        )}

        {selected && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelected(null)}>
            <motion.section role="dialog" aria-modal="true" aria-label={selected.title} className="modal details-modal" initial={{ y: 30 }} animate={{ y: 0 }} exit={{ y: 20 }} onClick={e => e.stopPropagation()}>
              <button className="close-button" aria-label="Close" onClick={() => setSelected(null)}><X /></button>
              {selected.image_urls?.length ? (
                <PhotoGallery
                  key={selected.id}
                  images={selected.image_urls}
                  title={selected.title}
                />
              ) : (
                <div className="detail-art">
                  <CategoryIcon category={selected.category} size={110} />
                </div>
              )}
              <div className="section-tag">{selected.kind === "donation" ? "DONATION" : "REQUEST"} / {selected.category}</div>
              <h2>{selected.title}</h2>
              <p>{selected.description}</p>
              <p><MapPin size={16} /> {selected.location} / {selected.condition}</p>
              <button className="button blue" onClick={() => toggleSave(selected.id)}>{saved.includes(selected.id) ? "Remove from saved" : "Save this listing"} <Heart /></button>
              <small>Posted by {selected.owner.full_name} / {selected.available ? "Available" : "Closed"}</small>

              {user?.id === selected.owner_id ? (
                <div className="sl-owner-actions">
                  <button onClick={() => startEditing(selected)}>
                    <Pencil size={15} /> Edit listing
                  </button>
                  <button onClick={() => changeAvailability(selected)}>
                    {selected.available ? "Mark as closed" : "Make available"}
                  </button>
                  <button onClick={() => deleteItem(selected)}>Delete listing</button>
                </div>
              ) : (
                <div>
          {selected.available ? (
            <button
              className="button lime sl-connect-button"
              onClick={() => openCommunity(selected)}
            >
              {selected.kind === "donation"
                ? "Request this item"
                : "Offer to help"}
              <MessageCircle size={19} />
            </button>
          ) : (
            <small>This listing is currently closed.</small>
          )}
          <small>Connect safely through SecondLife.</small>

          {user && (
            <button
              className="sl-care-report-link"
              onClick={() => {
                setCareTarget({
                  id: selected.id,
                  ownerId: selected.owner_id,
                  name: selected.title,
                  type: "listing"
                });
                setSelected(null);
                setCareOpen(true);
              }}
            >
              <Flag size={15} /> Report listing or block user
            </button>
          )}
        </div>
              )}
            </motion.section>
          </motion.div>
        )}

        {toast && <motion.div role="status" className="toast" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Check size={20} />{toast}</motion.div>}
      </AnimatePresence>
    </>
  );
}


import "./LivingTheme.css";
