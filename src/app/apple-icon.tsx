import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#2f6f5e",
          borderRadius: "40px",
        }}
      >
        <svg
          width="112"
          height="112"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#f7f8f6"
          strokeWidth="1.85"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3c2.5 3.2 3.8 6 3.8 8.6a3.8 3.8 0 1 1-7.6 0C8.2 9 9.5 6.2 12 3Z" />
          <path d="M5.2 13.5c2.2-.3 4.3.7 5.8 2.6" />
          <path d="M18.8 13.5c-2.2-.3-4.3.7-5.8 2.6" />
          <path d="M4 19.5h16" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
