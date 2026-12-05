import { Toaster as Sonner } from "sonner";

const Toaster = () => (
  <Sonner
    theme="light"
    position="bottom-center"
    style={
      {
        "--normal-bg": "var(--color-midnight)",
        "--normal-text": "#fff",
        "--normal-border": "transparent",
        "--border-radius": "12px",
        fontFamily: "var(--font-sans)",
      } as React.CSSProperties
    }
    toastOptions={{ actionButtonStyle: { background: "#fff", color: "var(--color-midnight)", fontWeight: 600 } }}
  />
);

export { Toaster };
