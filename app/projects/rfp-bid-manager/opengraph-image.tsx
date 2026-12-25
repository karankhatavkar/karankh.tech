import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

import { profile } from "@/app/data/profile";
import { rfpPage } from "@/app/data/rfp";

export const alt =
  "RFP Bid Manager: a construction tender, from RFP to award, as a four-storey building under a tower crane.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Same canvas as the other two share cards (`app/opengraph-image.tsx`), with a
// still of the 3D model standing on its lower edge. `building.png` is a capture
// of the page's own scene; retake it if the model changes.
export default async function RfpOpenGraphImage() {
  const building = await readFile(
    join(process.cwd(), "app/projects/rfp-bid-manager/building.png"),
    "base64",
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 84,
          backgroundColor: "#ffffff",
        }}
      >
        <img
          src={`data:image/png;base64,${building}`}
          alt=""
          width={600}
          height={560}
          style={{ position: "absolute", right: 48, bottom: 28 }}
        />
        <div
          style={{
            position: "absolute",
            top: 28,
            left: 28,
            right: 28,
            bottom: 28,
            display: "flex",
            border: "1px solid #e5e5e5",
            borderRadius: 20,
          }}
        />
        <div
          style={{
            display: "flex",
            fontSize: 22,
            letterSpacing: 6,
            color: "#737373",
          }}
        >
          {rfpPage.eyebrow.toUpperCase()}
        </div>
        <div style={{ display: "flex", flexDirection: "column", width: 480 }}>
          <div
            style={{
              display: "flex",
              fontSize: 76,
              fontWeight: 700,
              letterSpacing: -2,
              lineHeight: 1.04,
              color: "#0a0a0a",
            }}
          >
            {rfpPage.name}
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginTop: 22,
              fontSize: 30,
              lineHeight: 1.3,
              color: "#737373",
            }}
          >
            {rfpPage.deck.map(({ text }) => (
              <span key={text}>{text.trim()}</span>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "#0a0a0a" }}>
          {profile.name}
        </div>
      </div>
    ),
    { ...size },
  );
}
