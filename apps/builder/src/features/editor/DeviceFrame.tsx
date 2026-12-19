'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

// The page lives in an iframe so its @media rules react to the iframe width (tablet / mobile),
// not to the width of the editor window.
const FRAME_CSS = `
  html,body{margin:0;background:#fff}
  [data-node-id]{cursor:default}
  [data-node-id]:hover{outline:1px dashed #60a5fa;outline-offset:-1px}
  [data-selected="true"]{outline:2px solid #2563eb !important;outline-offset:-2px}
  [data-node-id]:empty{min-height:48px;outline:1px dashed #cbd5e1;outline-offset:-1px}
  [contenteditable]{outline:2px solid #f59e0b !important;cursor:text}
  .sw-drop{position:fixed;pointer-events:none;z-index:99999}
  .sw-drop-line{background:#2563eb;border-radius:2px}
  .sw-drop-box{border:2px solid #2563eb;background:rgba(37,99,235,.08)}
`;

export function DeviceFrame({
  width,
  children,
  onKeyDown,
}: {
  width: number | '100%';
  children: ReactNode;
  onKeyDown?: (e: KeyboardEvent) => void;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [mount, setMount] = useState<HTMLElement | null>(null);
  const keyRef = useRef(onKeyDown);
  keyRef.current = onKeyDown;

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const handler = (e: KeyboardEvent) => keyRef.current?.(e);
    const setup = () => {
      const d = frame.contentDocument;
      if (!d) return;
      d.head.innerHTML = `<meta name="viewport" content="width=device-width, initial-scale=1"><style>${FRAME_CSS}</style>`;
      d.addEventListener('keydown', handler);
      setMount(d.body);
    };
    if (frame.contentDocument?.readyState === 'complete') setup();
    frame.addEventListener('load', setup);
    return () => {
      frame.removeEventListener('load', setup);
      frame.contentDocument?.removeEventListener('keydown', handler);
    };
  }, []);

  return (
    <div className="mx-auto h-full transition-[width] duration-200" style={{ width, maxWidth: '100%' }}>
      <iframe
        ref={frameRef}
        title="Page canvas"
        className="h-full w-full border-0 bg-white shadow"
        srcDoc="<!doctype html><html><head></head><body></body></html>"
      />
      {mount ? createPortal(children, mount) : null}
    </div>
  );
}
