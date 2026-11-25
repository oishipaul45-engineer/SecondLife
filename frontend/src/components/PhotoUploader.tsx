import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, X, Plus } from "lucide-react";
import "./PhotoExperience.css";

type Props = {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
};

function Preview({ file, index, remove, disabled }: {
  file: File;
  index: number;
  remove: () => void;
  disabled?: boolean;
}) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);

    setUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <div className="sl-photo-preview">
      {url && <img src={url} alt={`Photograph ${index + 1}`} />}

      <span className="sl-photo-index">
        {index === 0 ? "COVER" : `0${index + 1}`}
      </span>

      <button
        type="button"
        aria-label={`Remove photograph ${index + 1}`}
        onClick={remove}
        disabled={disabled}
      >
        <X size={16} />
      </button>
    </div>
  );
}

export default function PhotoUploader({
  files,
  onChange,
  disabled
}: Props) {

  const input = useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = useState(false);

  const [error, setError] = useState("");

  function addFiles(incoming: File[]) {
    if (disabled) return;

    const accepted: File[] = [];

    let message = "";

    for (const file of incoming) {

      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        message = "Use JPEG, PNG or WebP photographs.";
        continue;
      }

      if (file.size > 8 * 1024 * 1024) {
        message = "Each photograph must be smaller than 8 MB.";
        continue;
      }

      if (files.length + accepted.length >= 4) {
        message = "You can upload a maximum of four photographs.";
        break;
      }

      accepted.push(file);
    }

    onChange([...files, ...accepted]);

    setError(message);
  }

  return (
    <div className="sl-uploader">

      <div className="sl-upload-heading">
        <span><Camera size={17} /> ITEM PHOTOGRAPHS</span>

        <span>{files.length} / 4</span>
      </div>

      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        disabled={disabled}
        onChange={event => {
          addFiles(Array.from(event.target.files || []));
          event.target.value = "";
        }}
      />

      {files.length === 0 ? (
        <button
          type="button"
          className={`sl-dropzone ${dragging ? "dragging" : ""}`}
          disabled={disabled}
          onClick={() => input.current?.click()}
          onDragOver={event => {
            event.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={event => {
            event.preventDefault();
            setDragging(false);
            addFiles(Array.from(event.dataTransfer.files));
          }}
        >
          <ImagePlus size={35} strokeWidth={1.5} />

          <strong>Give it a face.</strong>

          <span>Drop your photographs here or browse files.</span>

          <small>JPG / PNG / WEBP - MAX 8 MB EACH</small>
        </button>
      ) : (
        <div className="sl-photo-preview-grid">

          {files.map((file, index) => (
            <Preview
              key={`${file.name}-${file.lastModified}-${index}`}
              file={file}
              index={index}
              disabled={disabled}
              remove={() => onChange(files.filter((_, i) => i !== index))}
            />
          ))}

          {files.length < 4 && (
            <button
              type="button"
              className="sl-add-photo"
              disabled={disabled}
              onClick={() => input.current?.click()}
              onDragOver={event => event.preventDefault()}
              onDrop={event => {
                event.preventDefault();
                addFiles(Array.from(event.dataTransfer.files));
              }}
            >
              <Plus size={27} />
              Add more
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="sl-photo-error" role="alert">{error}</p>
      )}

      <small>
        Use clear photographs of the actual item. Avoid faces,
        addresses and private documents.
      </small>
    </div>
  );
}
