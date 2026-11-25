import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { X, Check, Pencil, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { editListing, imageUrl } from "../services/api";
import type { Listing } from "../services/api";
import PhotoUploader from "./PhotoUploader";
import "./ListingManagement.css";

type Props = {
  item: Listing;
  onClose: () => void;
  onSuccess: (item: Listing) => void;
};

const categories = [
  "Books",
  "Clothing",
  "Furniture",
  "Electronics",
  "Transport",
  "Other"
];

const conditions = [
  "Like new",
  "Good",
  "Fair",
  "Any usable condition"
];

export default function EditListingPanel({
  item,
  onClose,
  onSuccess
}: Props) {

  const [retained, setRetained] = useState(
    item.image_urls || []
  );

  const [photos, setPhotos] = useState<File[]>([]);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onClose();
    }

    window.addEventListener("keydown", escape);

    return () => window.removeEventListener("keydown", escape);
  }, [busy, onClose]);

  function changePhotos(files: File[]) {
    if (files.length + retained.length > 4) {
      setError("A listing can contain up to four photographs.");
      return;
    }

    setError("");
    setPhotos(files);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) return;

    if (
      item.kind === "donation" &&
      retained.length + photos.length === 0
    ) {
      setError("Please keep at least one photograph.");
      return;
    }

    const form = new FormData(event.currentTarget);

    setBusy(true);
    setError("");

    try {
      const updated = await editListing(
        item.id,
        {
          title: String(form.get("title")).trim(),
          category: String(form.get("category")),
          condition: String(form.get("condition")),
          location: String(form.get("location")).trim(),
          description: String(form.get("description")).trim(),
          kind: item.kind
        },
        retained,
        photos
      );

      onSuccess(updated);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save changes."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div
      className="modal-backdrop sl-edit-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={() => !busy && onClose()}
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-listing-title"
        className="modal sl-edit-panel"
        initial={{ y: 35, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 20, opacity: 0 }}
        onClick={event => event.stopPropagation()}
      >
        <button
          className="close-button"
          aria-label="Close"
          disabled={busy}
          onClick={onClose}
        >
          <X />
        </button>

        <div className="sl-edit-stamp">
          <Pencil size={25} />
        </div>

        <div className="section-tag">
          YOUR ITEM. YOUR STORY.
        </div>

        <h2 id="edit-listing-title">
          Give it an update.
        </h2>

        <p className="sl-edit-intro">
          Change the details of your {item.kind} without
          creating a new listing.
        </p>

        <form onSubmit={submit}>

          {retained.length > 0 && (
            <div className="sl-existing-photos">
              <div className="sl-upload-heading">
                EXISTING PHOTOGRAPHS
                <span>{retained.length} / 4</span>
              </div>

              <div className="sl-existing-grid">
                {retained.map((path, index) => (
                  <div key={path} className="sl-existing-photo">
                    <img
                      src={imageUrl(path)}
                      alt={`Existing photograph ${index + 1}`}
                    />

                    <button
                      type="button"
                      aria-label={`Remove photograph ${index + 1}`}
                      disabled={busy}
                      onClick={() =>
                        setRetained(old =>
                          old.filter(value => value !== path)
                        )
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {retained.length < 4 && (
            <PhotoUploader
              files={photos}
              onChange={changePhotos}
              disabled={busy}
            />
          )}

          <small>
            {retained.length + photos.length} of 4 photographs.
            Removed photographs are deleted only when you save.
          </small>

          <label>
            Item name
            <input
              name="title"
              defaultValue={item.title}
              required
              minLength={2}
              maxLength={100}
            />
          </label>

          <label>
            Category
            <select
              name="category"
              defaultValue={item.category}
            >
              {categories.map(category => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>

          <label>
            Condition
            <select
              name="condition"
              defaultValue={item.condition}
            >
              {conditions.map(condition => (
                <option key={condition}>{condition}</option>
              ))}
            </select>
          </label>

          <label>
            Locality
            <input
              name="location"
              defaultValue={item.location}
              required
              minLength={2}
              maxLength={100}
            />
          </label>

          <label>
            Description
            <textarea
              name="description"
              defaultValue={item.description}
              rows={4}
              required
              minLength={5}
              maxLength={500}
            />
          </label>

          {error && (
            <div className="sl-auth-error" role="alert">
              {error}
            </div>
          )}

          <button
            className="button blue"
            type="submit"
            disabled={busy}
          >
            {busy ? "Saving changes..." : "Save changes"}
            <Check size={20} />
          </button>
        </form>
      </motion.section>
    </motion.div>
  );
}
