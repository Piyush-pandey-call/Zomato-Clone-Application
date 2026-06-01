export const VegIndicator = ({ isVeg, size = 14, className = "" }) => {
  const color = isVeg ? "#16A34A" : "#DC2626";
  return (
    <span
      data-testid={isVeg ? "veg-indicator" : "non-veg-indicator"}
      title={isVeg ? "Vegetarian" : "Non-Vegetarian"}
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      style={{
        width: size, height: size,
        border: `1.5px solid ${color}`,
        borderRadius: 2,
      }}
    >
      <span
        style={{
          width: size * 0.45, height: size * 0.45,
          background: color, borderRadius: 9999,
          display: "inline-block",
        }}
      />
    </span>
  );
};

export default VegIndicator;
