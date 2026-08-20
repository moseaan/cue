import cueMark from "../../assets/cue-mark.png";

const HandyHand = ({
  width,
  height,
  className,
}: {
  width?: number | string;
  height?: number | string;
  className?: string;
}) => (
  <img
    src={cueMark}
    alt=""
    width={width || 28}
    height={height || 28}
    className={className}
    style={{
      width: width || 28,
      height: height || 28,
      objectFit: "contain",
      display: "block",
    }}
  />
);

export default HandyHand;
