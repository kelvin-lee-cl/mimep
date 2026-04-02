"use client";

import { useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

export type QRHandoverProps = {
  /** Public URL to install / O&M manual under /manuals */
  manualPath?: string;
};

export function QRHandover({ manualPath = "/manuals/sample-install.pdf" }: QRHandoverProps) {
  const [mockScan, setMockScan] = useState("");
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const url = useMemo(() => `${origin}${manualPath}`, [origin, manualPath]);

  return (
    <div className="stack qr-panel">
      <h3>QR handover</h3>
      <p className="muted">Static manuals live in <code>public/manuals</code>; QR encodes an absolute link for field use.</p>
      <div className="qr-wrap">
        <QRCodeSVG value={url} size={160} level="M" includeMargin />
      </div>
      <div className="stack">
        <label>
          Mock scanner input
          <input
            placeholder="Paste scanned URL or path"
            value={mockScan}
            onChange={(e) => setMockScan(e.target.value)}
          />
        </label>
        {mockScan && (
          <p className="muted small">
            Resolved: <a href={mockScan.startsWith("http") ? mockScan : `${origin}${mockScan}`}>open link</a>
          </p>
        )}
      </div>
    </div>
  );
}
