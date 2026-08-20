const HandyTextLogo = ({
  width,
  className,
}: {
  width?: number | string;
  className?: string;
}) => (
  <span
    className={className}
    style={{
      display: "inline-block",
      width: width || "auto",
      fontFamily: '"Inter Variable", Inter, system-ui, sans-serif',
      fontSize: 20,
      fontWeight: 500,
      letterSpacing: "0.01em",
      color: "var(--text, #fff)",
      lineHeight: 1,
    }}
  >
    CUE
  </span>
);

export default HandyTextLogo;
