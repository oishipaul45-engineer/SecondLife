import { useEffect, useState, lazy, Suspense } from "react";
import type { FormEvent } from "react";
import { ArrowUpRight, ArrowRight, Heart, Search, Plus, Menu, X, MapPin, Recycle, BookOpen, Armchair, Shirt, Laptop, Bike, Package, Gift, Check, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import "./App.css";

const Scene = lazy(() => import("./components/SecondLifeScene"));

type Item = {
  id: number;
  title: string;
  category: string;
  condition: string;
  location: string;
  description: string;
  kind: "donation" | "request";
};

const categories = [
  "All", "Books", "Clothing", "Furniture",
  "Electronics", "Transport", "Other"
];

const initialItems: Item[] = [
  { id: 1, title: "Engineering textbooks", category: "Books", condition: "Good", location: "Kolkata", description: "A collection of useful engineering textbooks.", kind: "donation" },
  { id: 2, title: "The little blue chair", category: "Furniture", condition: "Good", location: "Kolkata", description: "A comfortable chair looking for a new home.", kind: "donation" },
  { id: 3, title: "Winter essentials", category: "Clothing", condition: "Like new", location: "Kolkata", description: "Clean winter clothes ready to be passed on.", kind: "donation" },
  { id: 4, title: "A bicycle for a student", category: "Transport", condition: "Any usable condition", location: "Kolkata", description: "Looking for a bicycle for everyday travel.", kind: "request" },
  { id: 5, title: "Pre-loved headphones", category: "Electronics", condition: "Good", location: "Kolkata", description: "Working headphones with a little cosmetic wear.", kind: "donation" },
  { id: 6, title: "Study materials", category: "Books", condition: "Any usable condition", location: "Kolkata", description: "Looking for school-level study materials.", kind: "request" }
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
  const [items, setItems] = useState<Item[]>(() => load("secondlife-items-v1", initialItems));
  const [saved, setSaved] = useState<number[]>(() => load("secondlife-saved-v1", []));
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("all");
  const [modal, setModal] = useState<"donation" | "request" | null>(null);
  const [selected, setSelected] = useState<Item | null>(null);
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState("");
  const [show3D, setShow3D] = useState(() =>
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    localStorage.setItem("secondlife-items-v1", JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    localStorage.setItem("secondlife-saved-v1", JSON.stringify(saved));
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

  const visible = items.filter(item =>
    (category === "All" || item.category === category) &&
    (view === "all" || (view === "saved" ? saved.includes(item.id) : item.kind === view)) &&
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

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal) return;
    const data = new FormData(event.currentTarget);
    const item: Item = {
      id: Date.now(),
      title: String(data.get("title")).trim(),
      category: String(data.get("category")),
      condition: String(data.get("condition")),
      location: String(data.get("location")).trim(),
      description: String(data.get("description")).trim(),
      kind: modal
    };
    if (!item.title || !item.location || !item.description) return;
    setItems(old => [item, ...old]);
    setModal(null);
    setToast("Your listing has been saved on this device!");
    discover();
  }

  return (
    <>
      <div className="cursor-tag" aria-hidden="true"><Heart size={11} /></div>

      <header className="navbar">
        <a className="brand" href="#">
          second<span>life.</span><sup>02</sup>
        </a>
        <nav className={menu ? "navigation open" : "navigation"}>
          <button onClick={() => discover()}>Discover</button>
          <button onClick={() => discover("request")}>Community needs</button>
          <a href="#mission" onClick={() => setMenu(false)}>Our mission</a>
        </nav>
        <div className="nav-actions">
          <button className="saved-button" aria-label="Saved items" onClick={() => discover("saved")}>
            <Heart size={21} /> <span>{saved.length}</span>
          </button>
          <button className="nav-give" onClick={() => setModal("donation")}>Give something <ArrowUpRight size={17} /></button>
          <button className="menu-button" aria-label="Toggle menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-meta">
            <span><i /> THE GOOD THINGS GO ROUND.</span>
            <span>EST. 2026 / MADE FOR EVERYONE</span>
          </div>

          <motion.div className="hero-copy" initial={{ opacity: 0, y: 25 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <div className="hero-kicker">A LITTLE KINDNESS GOES A LONG WAY.</div>
            <h1>NOT WASTE.<br /><em>NOT WORTHLESS.</em><br /><span>JUST WAITING.</span></h1>
            <p>Somewhere, someone needs what you no longer do. Give your things another home, another purpose, another story.</p>
            <div className="hero-actions">
              <button className="button blue" onClick={() => setModal("donation")}>Give a second life <ArrowUpRight /></button>
              <button className="button lime" onClick={() => discover()}>Find something <ArrowRight /></button>
            </div>
          </motion.div>

          <div className="hero-art">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <span className="art-number">02.</span>
            <span className="art-caption">THE OBJECTS<br />WE LEAVE BEHIND.</span>
            <div className="scene">
              {show3D ? (
                <Suspense fallback={<div className="scene-fallback"><Armchair size={130} /></div>}>
                  <Scene />
                </Suspense>
              ) : (
                <div className="scene-fallback"><BookOpen size={85} /><Armchair size={145} /><Gift size={85} /></div>
              )}
            </div>
            <div className="round-stamp"><Recycle size={34} /><span>USE. REUSE.<br />REPEAT.</span></div>
            <div className="scene-controls">
              <span>{show3D ? "MOVE TO EXPLORE" : "STATIC EXPERIENCE"}</span>
              <button onClick={() => setShow3D(!show3D)}>{show3D ? "3D OFF" : "3D ON"}</button>
            </div>
          </div>

          <div className="hero-bottom"><span>01 / THE BEGINNING</span><a href="#discover">SCROLL TO DISCOVER <ArrowRight size={15} /></a></div>
        </section>

        <div className="ticker" aria-label="Give more, waste less">
          <div aria-hidden="true">
            {Array.from({ length: 4 }, (_, i) => <span key={i}>GIVE MORE <Sparkles /> WASTE LESS <Sparkles /> GOOD GOES ROUND <Sparkles /> </span>)}
          </div>
        </div>

        <section className="discover" id="discover">
          <div className="section-tag">01 / THE GOOD STUFF</div>
          <div className="section-heading">
            <h2>Old things.<br /><em>New beginnings.</em></h2>
            <p>Discover belongings looking for another home. No price tags. Just people helping people.</p>
          </div>

          <div className="filter-bar">
            <div className="view-tabs">
              {[["all", "Everything"], ["donation", "Available"], ["request", "Needed"], ["saved", "Saved"]].map(([value, label]) => (
                <button key={value} className={view === value ? "active" : ""} onClick={() => setView(value)}>{label}</button>
              ))}
            </div>
            <label className="search-box"><Search size={19} /><input aria-label="Search listings" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find something..." /></label>
          </div>

          <div className="categories">
            {categories.map(name => <button key={name} className={category === name ? "active" : ""} onClick={() => setCategory(name)}>{name}</button>)}
          </div>

          <div className="results-label">{visible.length} ITEMS / SAMPLE & LOCAL LISTINGS</div>

          <div className="item-grid">
            <AnimatePresence mode="popLayout">
              {visible.map((item, index) => (
                <motion.article layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} key={item.id} className="item-card">
                  <div className={`item-image art-${index % 5}`}>
                    <span className="item-code">SL / {String(item.id).slice(-4).padStart(4, "0")}</span>
                    <button className={`heart-button ${saved.includes(item.id) ? "liked" : ""}`} aria-label={saved.includes(item.id) ? "Remove saved item" : "Save item"} aria-pressed={saved.includes(item.id)} onClick={() => toggleSave(item.id)}><Heart size={21} fill={saved.includes(item.id) ? "currentColor" : "none"} /></button>
                    <motion.div className="item-symbol" whileHover={{ rotate: -8, scale: 1.12 }}><CategoryIcon category={item.category} /></motion.div>
                    <span className="item-tag">{item.kind === "donation" ? "FREE TO A GOOD HOME" : "COMMUNITY REQUEST"}</span>
                  </div>
                  <div className="item-information">
                    <div className="item-category">{item.category} / {item.condition}</div>
                    <h3>{item.title}</h3>
                    <div className="item-footer"><span><MapPin size={14} />{item.location}</span><button aria-label={`View ${item.title}`} onClick={() => setSelected(item)}><ArrowUpRight size={22} /></button></div>
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>

          {visible.length === 0 && <div className="empty"><Package size={45} /><h3>Nothing here yet.</h3><p>Try another category or search term.</p><button className="button lime" onClick={() => { setCategory("All"); setSearch(""); setView("all"); }}>See everything</button></div>}
        </section>

        <section className="request-section">
          <div>
            <div className="section-tag">02 / IT IS OKAY TO ASK.</div>
            <h2>Need<br />something<span>?</span></h2>
          </div>
          <div className="request-copy">
            <Heart size={48} strokeWidth={1.4} />
            <p>Everyone needs a little help sometimes. Post what you're looking for and give someone the opportunity to help.</p>
            <button className="button lime" onClick={() => setModal("request")}>Make a request <Plus /></button>
          </div>
        </section>

        <section className="mission" id="mission">
          <div className="section-tag">03 / SMALL ACTS. BIG CHANGE.</div>
          <h2>Less stuff.<br />More <em>humanity.</em></h2>
          <div className="mission-grid">
            <div><Gift size={36} /><strong>01.</strong><h3>Give what you can.</h3><p>Pass on usable belongings instead of throwing them away.</p></div>
            <div><Heart size={36} /><strong>02.</strong><h3>Receive with dignity.</h3><p>Everyone deserves access to the things they need.</p></div>
            <div><Recycle size={36} /><strong>03.</strong><h3>Keep good going.</h3><p>Give everyday objects a longer, more meaningful life.</p></div>
          </div>
        </section>
      </main>

      <footer>
        <div className="footer-logo">secondlife.</div>
        <div className="footer-bottom"><span>2026 / SECOND LIFE PROJECT</span><span>BUILT FOR PEOPLE. NOT PROFIT.</span><a href="#">BACK TO TOP <ArrowUpRight size={15} /></a></div>
      </footer>

      <AnimatePresence>
        {modal && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setModal(null)}>
            <motion.section role="dialog" aria-modal="true" aria-label={modal === "donation" ? "Donate an item" : "Request an item"} className="modal" initial={{ y: 35, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, opacity: 0 }} onClick={e => e.stopPropagation()}>
              <button className="close-button" aria-label="Close" onClick={() => setModal(null)}><X /></button>
              <div className="section-tag">EVERY LITTLE THING COUNTS.</div>
              <h2>{modal === "donation" ? "Give it a new life." : "Tell us what you need."}</h2>
              <form onSubmit={publish}>
                <label>Item name<input name="title" required maxLength={100} placeholder="e.g. A study table" /></label>
                <label>Category<select name="category">{categories.slice(1).map(name => <option key={name}>{name}</option>)}</select></label>
                <label>Condition<select name="condition"><option>Like new</option><option>Good</option><option>Fair</option><option>Any usable condition</option></select></label>
                <label>Locality<input name="location" required maxLength={80} placeholder="Area or city, not your home address" /></label>
                <label>Description<textarea name="description" required maxLength={500} rows={3} placeholder="Tell us a little about the item..." /></label>
                <button className="button blue" type="submit">Save {modal === "donation" ? "donation" : "request"} <ArrowUpRight /></button>
                <small>Prototype: listings are saved in this browser only.</small>
              </form>
            </motion.section>
          </motion.div>
        )}

        {selected && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelected(null)}>
            <motion.section role="dialog" aria-modal="true" aria-label={selected.title} className="modal details-modal" initial={{ y: 30 }} animate={{ y: 0 }} exit={{ y: 20 }} onClick={e => e.stopPropagation()}>
              <button className="close-button" aria-label="Close" onClick={() => setSelected(null)}><X /></button>
              <div className="detail-art"><CategoryIcon category={selected.category} size={110} /></div>
              <div className="section-tag">{selected.kind === "donation" ? "DONATION" : "REQUEST"} / {selected.category}</div>
              <h2>{selected.title}</h2>
              <p>{selected.description}</p>
              <p><MapPin size={16} /> {selected.location} / {selected.condition}</p>
              <button className="button blue" onClick={() => toggleSave(selected.id)}>{saved.includes(selected.id) ? "Remove from saved" : "Save this listing"} <Heart /></button>
              <small>{selected.id <= 6 ? "Illustrative sample listing. Not an actual donation." : "Local listing. Community messaging will be added with the backend."}</small>
            </motion.section>
          </motion.div>
        )}

        {toast && <motion.div role="status" className="toast" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Check size={20} />{toast}</motion.div>}
      </AnimatePresence>
    </>
  );
}

