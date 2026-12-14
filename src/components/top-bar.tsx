"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { sections } from "@/data/sections";

function Menu({
  label,
  wide,
  children,
}: {
  label: string;
  wide: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node))
        ref.current?.removeAttribute("open");
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);
  return (
    <details
      ref={ref}
      className={`flex h-full ${wide ? "relative" : "static"}`}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          ref.current?.removeAttribute("open");
          ref.current?.querySelector("summary")?.focus();
          event.stopPropagation();
        }
      }}
    >
      <summary className="flex h-full cursor-pointer list-none items-center px-1 text-gray-700 hover:bg-amber-100">
        {label}
      </summary>
      <div
        className={`pixelated-window absolute top-full mt-1 max-h-[70dvh] overflow-auto bg-amber-50 p-1 ${
          wide ? "left-0 w-56" : "left-2 right-2 w-auto"
        }`}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("button"))
            ref.current?.removeAttribute("open");
        }}
      >
        {children}
      </div>
    </details>
  );
}

const menuButton =
  "retro-font block w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-amber-200";

function WifiIcon() {
  return (
    <div className="flex items-end gap-px" style={{ height: 14 }}>
      <div className="w-1 bg-gray-600" style={{ height: 5 }}></div>
      <div className="w-1 bg-gray-600" style={{ height: 8 }}></div>
      <div className="w-1 bg-gray-600" style={{ height: 12 }}></div>
      <div className="w-1 bg-gray-600" style={{ height: 14 }}></div>
    </div>
  );
}

function BatteryIcon() {
  return (
    <div className="flex items-center gap-1">
      <div className="relative flex items-center">
        <div
          className="pixelated-border relative bg-gray-100"
          style={{ width: 22, height: 11, border: "2px solid #4b5563" }}
        >
          <div
            className="absolute inset-y-0 left-0 bg-green-500"
            style={{ width: "69%" }}
          />
        </div>
        <div className="bg-gray-600" style={{ width: 3, height: 5 }} />
      </div>
      <span className="font-mono text-xs text-gray-700">69%</span>
    </div>
  );
}

function VolumeIcon() {
  return (
    <div className="flex items-center gap-px">
      <div className="flex items-center">
        <div className="bg-gray-600" style={{ width: 4, height: 8 }} />
        <div
          className="bg-gray-600"
          style={{
            width: 5,
            height: 12,
            clipPath: "polygon(0 25%, 100% 0%, 100% 100%, 0 75%)",
          }}
        />
      </div>
      <div className="ml-0.5 flex flex-col justify-center gap-px">
        <div className="h-px w-2 rounded-full bg-gray-600" />
        <div className="h-px w-3 rounded-full bg-gray-600" />
        <div className="h-px w-2 rounded-full bg-gray-600" />
      </div>
    </div>
  );
}

interface TopBarProps {
  osName: string;
  currentDate: string;
  isMobile?: boolean;
  onOpen: (id: string) => void;
  onHelp: () => void;
  onNextWallpaper: () => void;
  onScreensaver: () => void;
  onAbout: () => void;
  notifications: boolean;
  onToggleNotifications: () => void;
}

export default function TopBar({
  osName,
  currentDate,
  isMobile = false,
  onOpen,
  onHelp,
  onNextWallpaper,
  onScreensaver,
  onAbout,
  notifications,
  onToggleNotifications,
}: TopBarProps) {
  return (
    <header className="relative z-[200] flex h-9 shrink-0 items-center justify-between border-b border-gray-400 bg-gray-200 px-2 text-sm shadow-sm">
      <div className="flex h-full items-center gap-2 sm:gap-3">
        <span className="font-bold">{osName}</span>
        <nav
          aria-label="PersonalOS menus"
          className="flex h-full items-center gap-2 sm:gap-3"
        >
          <Menu label="Apps" wide={!isMobile}>
            {sections.map((section) => (
              <button
                key={section.id}
                type="button"
                className={menuButton}
                onClick={() => onOpen(section.id)}
              >
                {section.title}
              </button>
            ))}
          </Menu>
          <Menu label="File" wide={!isMobile}>
            <button type="button" className={menuButton} onClick={onAbout}>
              About This Computer
            </button>
            <button
              type="button"
              className={menuButton}
              onClick={onNextWallpaper}
            >
              Change wallpaper
            </button>
            <button
              type="button"
              className={menuButton}
              onClick={onScreensaver}
            >
              Start screensaver
            </button>
            <button
              type="button"
              className={menuButton}
              onClick={onToggleNotifications}
              aria-pressed={notifications}
            >
              {notifications ? "Mute" : "Enable"} playful notifications
            </button>
          </Menu>
          <button
            type="button"
            className="flex h-full items-center px-1 text-gray-700 hover:bg-amber-100"
            onClick={onHelp}
          >
            Help
          </button>
        </nav>
      </div>

      <div className="flex items-center gap-4">
        {!isMobile && (
          <>
            <WifiIcon />
            <VolumeIcon />
            <BatteryIcon />
          </>
        )}
        <time className="font-mono text-[10px] text-gray-700 sm:text-xs">
          {isMobile ? currentDate.split(" | ")[1] : currentDate}
        </time>
      </div>
    </header>
  );
}
