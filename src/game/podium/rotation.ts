/** Keep native transform strings finite and out of scientific/subnormal notation. */
export function rotationDegrees(angle: number): `${number}deg` {
  "worklet";
  // Android Reanimated's C++ serializer uses std::stod for angle strings.
  // Settled springs can produce subnormal values, which make stod throw.
  const bounded = Number.isFinite(angle) ? angle % 360 : 0;
  const rounded = Math.round(bounded * 10_000) / 10_000;
  return `${rounded}deg`;
}
