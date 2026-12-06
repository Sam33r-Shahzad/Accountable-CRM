import { Toaster as Sonner } from "sonner";

const Toaster = () => (
  <Sonner
    theme="light"
    position="bottom-center"
    style={
      {
        "--normal-bg": "var(--color-callout)",
        "--normal-text": "var(--color-callout-foreground)",
        "--normal-border": "transparent",
        "--border-radius": "12px",
        fontFamily: "var(--font-sans)",
      } as React.CSSProperties
    }
    toastOptions={{ actionButtonStyle: { background: "var(--color-callout-foreground)", color: "var(--color-callout)", fontWeight: 600 } }}
  />
);

export { Toaster };
