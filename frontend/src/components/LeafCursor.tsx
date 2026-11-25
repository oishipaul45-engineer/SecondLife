
import { useEffect, useRef } from "react";
import "./LeafCursor.css";

export default function LeafCursor() {
  const cursor = useRef<HTMLDivElement>(null);
  const particles = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const media = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)"
    );

    if (!media.matches) return;

    const leaf = cursor.current;
    const layer = particles.current;

    if (!leaf || !layer) return;

    const cursorElement = leaf;
    const particleLayer = layer;

    let x = 0;
    let y = 0;
    let frame = 0;
    let enabled = true;
    let visible = false;

    function render() {
      cursorElement.style.transform =
        `translate3d(${x}px, ${y}px, 0)`;

      frame = requestAnimationFrame(render);
    }

    function isTextField(target: Element | null) {
      return Boolean(target?.closest(
        "input, textarea, select, [contenteditable='true'], [contenteditable='']"
      ));
    }

    function move(event: PointerEvent) {
      x = event.clientX;
      y = event.clientY;

      const target = event.target instanceof Element
        ? event.target : null;

      const textField = isTextField(target);

      const interactive = Boolean(target?.closest(
        "button, a, summary, label, [role='button']"
      ));

      visible = !textField && event.pointerType === "mouse";

      cursorElement.classList.toggle("visible", visible);
      cursorElement.classList.toggle("interactive", interactive);

      document.documentElement.classList.toggle(
        "sl-leaf-active", visible
      );
    }

    function hide() {
      visible = false;

      cursorElement.classList.remove("visible");

      document.documentElement.classList.remove(
        "sl-leaf-active"
      );
    }

    function burst(event: PointerEvent) {
      if (!enabled || !visible || event.button !== 0) return;

      cursorElement.classList.remove("pressed");

      void cursorElement.offsetWidth;

      cursorElement.classList.add("pressed");

      for (let i = 0; i < 6; i++) {
        const particle = document.createElement("span");

        particle.className = "sl-leaf-particle";

        const angle = (Math.PI * 2 / 6) * i;

        const distance = 22 + Math.random() * 20;

        particle.style.left = `${event.clientX}px`;
        particle.style.top = `${event.clientY}px`;

        particle.style.setProperty(
          "--leaf-dx",
          `${Math.cos(angle) * distance}px`
        );

        particle.style.setProperty(
          "--leaf-dy",
          `${Math.sin(angle) * distance + 12}px`
        );

        particle.style.setProperty(
          "--leaf-rotation",
          `${Math.random() * 180 - 90}deg`
        );

        particleLayer.appendChild(particle);

        particle.addEventListener(
          "animationend",
          () => particle.remove(),
          { once: true }
        );
      }
    }

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", burst);
    window.addEventListener("blur", hide);

    document.documentElement.addEventListener(
      "pointerleave", hide
    );

    frame = requestAnimationFrame(render);

    function disable() {
      enabled = media.matches;

      if (!enabled) hide();
    }

    media.addEventListener("change", disable);

    return () => {
      cancelAnimationFrame(frame);

      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", burst);
      window.removeEventListener("blur", hide);

      document.documentElement.removeEventListener(
        "pointerleave", hide
      );

      media.removeEventListener("change", disable);

      document.documentElement.classList.remove(
        "sl-leaf-active"
      );

      particleLayer.replaceChildren();
    };
  }, []);

  return (
    <>
      <div
        ref={cursor}
        className="sl-leaf-cursor"
        aria-hidden="true"
      >
        <svg
          className="sl-leaf-art"
          viewBox="0 0 40 40"
          fill="none"
        >
          <path
            className="sl-leaf-fill"
            d="M9 28 C-1 12 17 5 33 3 C36 21 25 36 9 28Z"
          />

          <path
            className="sl-leaf-veins"
            d="M3 36 Q17 19 30 6 M14 23 L10 13 M20 17 L28 19"
          />
        </svg>
      </div>

      <div
        className="sl-leaf-particles"
        ref={particles}
        aria-hidden="true"
      />
    </>
  );
}
