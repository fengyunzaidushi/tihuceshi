import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "鹈鹕测试 Pelican Test · API 模型能力测试",
  description: "在浏览器中对 GPT 兼容接口进行推理、计算、代码、指令遵循和 SVG 绘图测试，比较不同中转站的表现。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
