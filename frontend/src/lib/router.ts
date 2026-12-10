import { useEffect, useState } from "react";

export type Route =
  | { name: "dashboard" }
  | { name: "task"; id: string }
  | { name: "audit" };

function parse(hash: string): Route {
  const path = hash.replace(/^#/, "") || "/";
  if (path.startsWith("/tasks/")) {
    return { name: "task", id: decodeURIComponent(path.slice("/tasks/".length)) };
  }
  if (path.startsWith("/audit")) return { name: "audit" };
  return { name: "dashboard" };
}

export function navigate(path: string) {
  if (window.location.hash === `#${path}`) return;
  window.location.hash = path;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash));

  useEffect(() => {
    const onChange = () => {
      setRoute(parse(window.location.hash));
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return route;
}
