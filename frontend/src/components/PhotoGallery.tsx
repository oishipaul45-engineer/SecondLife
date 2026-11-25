import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { imageUrl } from "../services/api";
import "./PhotoExperience.css";

export default function PhotoGallery({
  images,
  title
}: {
  images: string[];
  title: string;
}) {

  const [active, setActive] = useState(0);

  if (!images.length) return null;

  const index = active % images.length;

  function move(direction: number) {
    setActive(old =>
      (old + direction + images.length) % images.length
    );
  }

  return (
    <div className="sl-gallery">
      <div className="sl-gallery-main">

        <img
          src={imageUrl(images[index])}
          alt={`${title}, view ${index + 1}`}
        />

        <span className="sl-gallery-counter">
          {index + 1} / {images.length}
        </span>

        {images.length > 1 && (
          <>
            <button
              className="sl-gallery-prev"
              aria-label="Previous photograph"
              onClick={() => move(-1)}
            >
              <ChevronLeft />
            </button>

            <button
              className="sl-gallery-next"
              aria-label="Next photograph"
              onClick={() => move(1)}
            >
              <ChevronRight />
            </button>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="sl-gallery-thumbnails">

          {images.map((image, i) => (
            <button
              key={image}
              className={index === i ? "active" : ""}
              onClick={() => setActive(i)}
              aria-label={`Show photograph ${i + 1}`}
              aria-pressed={index === i}
            >
              <img
                src={imageUrl(image)}
                alt=""
                loading="lazy"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
