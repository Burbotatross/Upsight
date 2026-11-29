import type { Product } from "./types";

export default function ProductArt({ p }: { p: Product }) {
  const colors: Record<string, string> = { Black: "#333a39", Stone: "#a69e8c", Olive: "#66745b", Navy: "#394b62", Cream: "#d4c7aa", Rust: "#9b654e" };
  const fill = colors[p.color] || "#888";
  return <svg className="product-art" viewBox="0 0 240 170" role="img" aria-label={`Illustration of ${p.title}`}>
    <rect width="240" height="170" fill="#eeeae3" />
    <ellipse cx="120" cy="151" rx="65" ry="7" fill="#dcd7ce" />
    {p.category === "Footwear" ? <>
      <path d="M36 112 Q78 100 89 65 L116 76 L143 108 Q180 115 197 126 L194 140 H44 Q31 137 36 112Z" fill={fill} />
      <path d="M36 133 H196 L194 144 H42Z" fill="#f9f5e9" />
      <path d="M97 85 L126 101 M92 95 L119 109" stroke="#e5e0d6" strokeWidth="4" />
    </> : p.category === "Accessories" ? <>
      <path d="M85 65 V47 Q120 11 155 47 V65" stroke={fill} strokeWidth="8" fill="none" />
      <path d="M67 63 H173 L185 145 H55Z" fill={fill} />
      <path d="M76 78 H164" stroke="#fff" opacity=".3" />
    </> : p.category === "Bottoms" ? <path d="M78 25 H162 L175 145 H128 L120 76 L111 145 H65Z" fill={fill} /> : <>
      <path d="M83 32 L105 23 H135 L157 32 L198 75 L173 98 L159 78 V145 H81 V78 L67 98 L42 75Z" fill={fill} />
      <path d="M105 23 Q120 51 135 23" fill="none" stroke="#e8e3d8" strokeWidth="3" />
      {p.category === "Jackets" && <path d="M120 44 V145 M91 95 H109 M131 95 H149" stroke="#eee" opacity=".7" strokeWidth="2" />}
    </>}
  </svg>;
}
