"use client";

import { useEffect, useRef, useState } from "react";

import { useLiveJson } from "@/hooks/useLiveJson";
import {
  spotifyStatusLabel,
  type SpotifyLinkStatus,
} from "@/lib/spotify-status";

interface NowPlaying {
  isPlaying: boolean;
  status?: SpotifyLinkStatus;
  title?: string;
  artist?: string;
  albumImage?: string;
  progress?: number;
  duration?: number;
}

function EqBars() {
  return (
    <div className="flex items-end gap-px" style={{ height: 18 }}>
      <div
        className="eq-bar-1 w-1.5 rounded-sm bg-green-500"
        style={{ height: 4 }}
      />
      <div
        className="eq-bar-2 w-1.5 rounded-sm bg-green-500"
        style={{ height: 10 }}
      />
      <div
        className="eq-bar-3 w-1.5 rounded-sm bg-green-400"
        style={{ height: 14 }}
      />
      <div
        className="eq-bar-4 w-1.5 rounded-sm bg-green-500"
        style={{ height: 6 }}
      />
      <div
        className="eq-bar-5 w-1.5 rounded-sm bg-green-500"
        style={{ height: 12 }}
      />
    </div>
  );
}

const INITIAL_X = () =>
  typeof window !== "undefined" ? window.innerWidth - 252 : 1200;
const INITIAL_Y = () =>
  typeof window !== "undefined" ? window.innerHeight - 130 : 600;

function clampWidget(x: number, y: number) {
  if (typeof window === "undefined") return { x, y };
  return {
    x: Math.max(0, Math.min(x, Math.max(0, window.innerWidth - 236))),
    y: Math.max(36, Math.min(y, Math.max(36, window.innerHeight - 36))),
  };
}

export default function NowPlayingWidget() {
  const { data, error } = useLiveJson<NowPlaying | null>(
    "/api/spotify/now-playing",
    null,
    30_000,
  );
  const [collapsed, setCollapsed] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const offset = useRef({ x: 0, y: 0 });
  const live = useRef(pos);
  const widgetRef = useRef<HTMLDivElement>(null);

  // Set initial position client-side and keep the title bar reachable.
  useEffect(() => {
    const place = (x: number, y: number) => {
      const next = clampWidget(x, y);
      live.current = next;
      setPos(next);
    };
    place(INITIAL_X(), INITIAL_Y());
    const onResize = () =>
      setPos((prev) => {
        const next = clampWidget(prev.x, prev.y);
        live.current = next;
        return next.x === prev.x && next.y === prev.y ? prev : next;
      });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const origin = live.current;
    const onMove = (e: MouseEvent) => {
      const next = clampWidget(
        e.clientX - offset.current.x,
        e.clientY - offset.current.y,
      );
      live.current = next;
      const el = widgetRef.current;
      if (!el) return;
      el.style.left = `${next.x}px`;
      el.style.top = `${next.y}px`;
    };
    const onUp = () => {
      setDragging(false);
      const next = live.current;
      if (next.x !== origin.x || next.y !== origin.y) setPos(next);
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
  }, [dragging]);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    offset.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
    live.current = pos;
    setDragging(true);
  };

  const fmt = (ms: number) => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  const progressPct =
    data?.progress && data?.duration
      ? Math.round((data.progress / data.duration) * 100)
      : 0;

  const offline =
    data?.status === "logged-out" || data?.status === "unconfigured"
      ? data.status
      : null;

  if (!data || error || (!offline && !data.isPlaying)) return null;

  return (
    <div
      ref={widgetRef}
      className="pixelated-window absolute select-none bg-gray-900 text-white"
      style={{ left: pos.x, top: pos.y, width: 236, zIndex: 35 }}
    >
      {/* title bar — drag handle */}
      <div
        className="flex cursor-move items-center justify-between bg-gray-800 px-2 py-1"
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center gap-1.5">
          <div
            className={`h-2 w-2 rounded-full ${offline ? "bg-amber-400" : "bg-green-400"}`}
          ></div>
          <span className="retro-font text-xs text-green-400">NOW_PLAYING</span>
        </div>
        <button
          type="button"
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand now playing" : "Collapse now playing"}
          className="retro-font px-1 text-xs text-gray-400 hover:text-white"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => setCollapsed((c) => !c)}
        >
          {collapsed ? "▲" : "▼"}
        </button>
      </div>

      {!collapsed && offline && (
        <div className="p-2">
          <div className="retro-font text-xs text-amber-300">
            {spotifyStatusLabel(offline)}
          </div>
        </div>
      )}

      {!collapsed && !offline && (
        <div className="space-y-2 p-2">
          {/* track info row */}
          <div className="flex items-center gap-2">
            {data.albumImage ? (
              <img
                src={data.albumImage}
                alt=""
                width={40}
                height={40}
                decoding="async"
                className="pixelated-border h-10 w-10 flex-shrink-0 object-cover"
              />
            ) : (
              <div className="pixelated-border h-10 w-10 flex-shrink-0 bg-gradient-to-br from-purple-500 to-pink-600" />
            )}
            <div className="min-w-0 flex-1">
              <div className="retro-font truncate text-xs text-white">
                {data.title}
              </div>
              <div className="retro-font truncate text-xs text-gray-400">
                {data.artist}
              </div>
            </div>
            <EqBars />
          </div>

          {/* progress bar */}
          <div className="h-1 w-full bg-gray-700">
            <div
              className="h-1 bg-green-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="retro-font flex justify-between text-xs text-gray-400">
            <span>{fmt(data.progress!)}</span>
            <span>{fmt(data.duration!)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
