import { useEffect, useState } from "react";

export type Route =
  | { name: "landing" }
  | { name: "dashboard" }
  | { name: "task"; id: string }
  | { name: "audit" };

function parse(hash: string): Route {
  const path = hash.replace(/^#/, "") || "/";
  if (path.startsWith("/tasks/")) {
    return { name: "task", id: decodeURIComponent(path.slice("/tasks/".length)) };
  }
  if (path.startsWith("/audit")) return { name: "audit" };
  if (path.startsWith("/queue")) return { name: "dashboard" };
  return { name: "landing" };
}

export function navigate(path: string) {
  if (window.location.hash === `#${path}`) return;
  window.location.hash = path;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash));

  useEffect(() => {
    const onChange = () => {
      const hash = window.location.hash;
      setRoute(parse(hash));
      // Only reset scroll for app routes. In-page anchors (#how-it-works) should keep their target.
      if (!hash || hash === "#" || hash.startsWith("#/")) {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      }
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return route;
}
